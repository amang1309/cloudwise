const cfg = require('../config/cloudConfig');

const HOURS = 24;
const round = n => Math.round(n * 100) / 100;
const sum = a => a.reduce((x, y) => x + y, 0);
const fail = msg => Object.assign(new Error(msg), { status: 400 });

function validate(body = {}) {
  const num = (key, max) => {
    const v = body[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max)
      throw fail(`${key} must be a number from 0 to ${max}`);
    return v;
  };
  const bool = (key, fallback) => {
    const v = body[key] ?? fallback;
    if (typeof v !== 'boolean') throw fail(`${key} must be true or false`);
    return v;
  };

  const traffic = body.traffic ??
    (Object.hasOwn(cfg.templates, body.template) ? cfg.templates[body.template] : null);
  if (!Array.isArray(traffic) || traffic.length !== HOURS ||
      traffic.some(v => typeof v !== 'number' || !(v >= 0 && v <= 100000)))
    throw fail('Provide traffic (24 numbers, 0 to 100000 req/s) or a valid template');

  const users = num('users', 10000000);
  if (!Number.isInteger(users)) throw fail('users must be a whole number');

  const vmSize = body.vmSize ?? 'auto';
  if (vmSize !== 'auto' && !Object.hasOwn(cfg.vm, vmSize))
    throw fail('vmSize must be auto, small, medium or large');

  return {
    users,
    traffic,
    storageGb: num('storageGb', 1000000),
    dataOutGb: num('dataOutGb', 1000000),
    needsOsControl: bool('needsOsControl'),
    dataOnCampus: bool('dataOnCampus'),
    sharedWithInstitutions: bool('sharedWithInstitutions', false),
    vmSize
  };
}

const needed = (traffic, capacity) => traffic.map(rps =>
  Math.max(cfg.minInstances, Math.ceil((rps * 100) / (capacity * cfg.targetUtilisationPct))));

// billed = instances requested each hour; serving = instances that are ready
function simulate(traffic, unit, step = Infinity) {
  const need = needed(traffic, unit.capacity);
  const billed = [];
  let prev = need[HOURS - 1];
  for (let i = 0; i < HOURS * 2; i++) { // two days gives a steady daily cycle
    prev = Math.min(need[i % HOURS], prev + step);
    billed[i % HOURS] = prev;
  }
  const serving = billed.map((_, h) => Math.min(...Array.from(
    { length: cfg.scaleUpDelayHours + 1 },
    (_, k) => billed[(h - (k % HOURS) + HOURS) % HOURS])));

  const peak = Math.max(...need);
  const hourCost = unit.pricePerHour * cfg.daysPerMonth;
  return {
    needed: need,
    billed,
    serving,
    fixed: peak,
    wastePct: round((1 - sum(need) / (peak * HOURS)) * 100),
    moneySaved: round((peak * HOURS - sum(billed)) * hourCost),
    monthlyCompute: round(sum(billed) * hourCost),
    breaches: need.flatMap((n, h) => serving[h] < n
      ? [{ hour: h, needed: n, serving: serving[h], overloaded: traffic[h] > serving[h] * unit.capacity }]
      : [])
  };
}

function breakdown(key, compute, input) {
  const charged = cfg.chargesStorageTransfer[key];
  const storage = charged ? input.storageGb * cfg.storagePerGbMonth : 0;
  const transfer = charged ? input.dataOutGb * cfg.transferPerGb : 0;
  return {
    compute: round(compute),
    storage: round(storage),
    transfer: round(transfer),
    total: round(compute + storage + transfer)
  };
}

const cheapest = list => list.reduce((best, x) => (x.compute < best.compute ? x : best));

function recommend(input) {
  const peak = Math.max(...input.traffic);
  const avg = sum(input.traffic) / HOURS;
  const ratio = avg ? round(peak / avg) : 0;

  let deploymentModel, deploymentReason;
  if (input.dataOnCampus && ratio >= cfg.burstRatio) {
    deploymentModel = 'Hybrid';
    deploymentReason = `Data must stay on campus, and peak traffic is ${ratio}x the average, so keep data private and burst to public cloud.`;
  } else if (input.dataOnCampus) {
    deploymentModel = 'Private';
    deploymentReason = `Data must stay on campus, and traffic is steady (peak is ${ratio}x the average).`;
  } else if (input.sharedWithInstitutions) {
    deploymentModel = 'Community';
    deploymentReason = 'The system is shared by institutions with common needs.';
  } else {
    deploymentModel = 'Public';
    deploymentReason = 'No campus data rule or shared ownership applies, so use pay-as-you-go public cloud.';
  }

  let serviceModel, serviceReason;
  if (input.needsOsControl) {
    serviceModel = 'IaaS';
    serviceReason = 'You need OS-level control, which only IaaS provides among the three.';
  } else if (!input.dataOnCampus && input.users <= cfg.saasMaxUsers) {
    serviceModel = 'SaaS';
    serviceReason = `With ${input.users} users and no OS or campus data need, a subscription avoids all operations work.`;
  } else {
    serviceModel = 'PaaS';
    serviceReason = `No OS control is needed for ${input.users} users, so let the platform manage servers.`;
  }
  return { serviceModel, serviceReason, deploymentModel, deploymentReason };
}

function estimate(body) {
  const input = validate(body);
  const sizes = Object.keys(cfg.vm);
  const hours = HOURS * cfg.daysPerMonth;

  const onDemand = sizes.map(size => {
    const sim = simulate(input.traffic, cfg.vm[size]);
    return { size, sim, compute: sim.monthlyCompute };
  });
  const iaas = input.vmSize === 'auto' ? cheapest(onDemand) : onDemand.find(x => x.size === input.vmSize);
  const paas = simulate(input.traffic, cfg.paas, cfg.paas.scaleStep);

  const reservedRate = size => cfg.vm[size].pricePerHour * (1 - cfg.reservedDiscount) * hours;
  const reserved = cheapest(sizes.map(size => {
    const instances = Math.max(...needed(input.traffic, cfg.vm[size].capacity));
    return { size, instances, compute: instances * reservedRate(size) };
  }));

  // Try every reserved base count for every size
  const mixed = cheapest(sizes.flatMap(size => {
    const need = needed(input.traffic, cfg.vm[size].capacity);
    return Array.from({ length: Math.max(...need) + 1 }, (_, base) => ({
      size,
      reservedInstances: base,
      compute: base * reservedRate(size) +
        sum(need.map(n => Math.max(n - base, 0))) * cfg.vm[size].pricePerHour * cfg.daysPerMonth
    }));
  }));

  const servers = Math.max(...needed(input.traffic, cfg.onPrem.capacity));
  const onPremCompute = servers * (cfg.onPrem.capex / cfg.onPrem.months + cfg.onPrem.upkeepPerMonth);

  const costs = {
    iaasOnDemand: { size: iaas.size, ...breakdown('iaas', iaas.compute, input) },
    iaasReserved: { size: reserved.size, instances: reserved.instances, ...breakdown('reserved', reserved.compute, input) },
    paas: breakdown('paas', paas.monthlyCompute, input),
    saas: breakdown('saas', input.users * cfg.saasPerUserMonth, input),
    onPremise: { servers, ...breakdown('onPrem', onPremCompute, input) }
  };
  const mixedPlan = { size: mixed.size, reservedInstances: mixed.reservedInstances, ...breakdown('mixed', mixed.compute, input) };

  const cloudMonthly = Math.min(mixedPlan.total,
    ...['iaasOnDemand', 'iaasReserved', 'paas', 'saas'].map(k => costs[k].total));
  const series = Array.from({ length: cfg.breakEvenHorizonMonths }, (_, i) => ({
    month: i + 1,
    cloud: round(cloudMonthly * (i + 1)),
    onPremise: servers * (cfg.onPrem.capex + cfg.onPrem.upkeepPerMonth * (i + 1))
  }));

  return {
    input,
    recommendation: recommend(input),
    costs,
    mixedPlan,
    elasticity: { iaas: { size: iaas.size, ...iaas.sim }, paas },
    breakEven: { month: series.find(p => p.onPremise < p.cloud)?.month ?? null, series }
  };
}

const rules = () => [
  `Instances = ceil(req/s / (capacity x ${cfg.targetUtilisationPct}%)), minimum ${cfg.minInstances}.`,
  `A new instance serves traffic after ${cfg.scaleUpDelayHours} hour(s). PaaS adds ${cfg.paas.scaleStep} instance at a time.`,
  'An SLA breach is an hour where ready instances are fewer than needed instances.',
  `Data on campus and peak/average of ${cfg.burstRatio} or more: Hybrid. Data on campus otherwise: Private.`,
  'No campus rule but shared between institutions: Community. Otherwise: Public.',
  'OS control needed: IaaS.',
  `No OS control, no campus data rule and at most ${cfg.saasMaxUsers} users: SaaS. Otherwise: PaaS.`,
  'Storage and transfer are charged for IaaS, PaaS and mixed plans, not for SaaS or on-premise.',
  'IaaS size is the cheapest for your traffic unless you choose one.'
];

module.exports = { validate, estimate, rules };