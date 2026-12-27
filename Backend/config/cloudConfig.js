module.exports = {
  problemNumber: 2,

  // System parameters (page 1)
  targetUtilisationPct: 70,
  minInstances: 1,
  scaleUpDelayHours: 1,

  daysPerMonth: 30,

  // ABES Cloud rate card (INR)
  vm: {
    small: { label: 'VM Small', pricePerHour: 4, capacity: 100 },
    medium: { label: 'VM Medium', pricePerHour: 8, capacity: 200 },
    large: { label: 'VM Large', pricePerHour: 16, capacity: 400 }
  },
  reservedDiscount: 0.4,
  paas: { pricePerHour: 6, capacity: 150, scaleStep: 1 },
  saasPerUserMonth: 150,
  onPrem: { capex: 240000, months: 36, upkeepPerMonth: 3000, capacity: 400 },
  storagePerGbMonth: 2,
  transferPerGb: 5,

  // Our assumptions (not fixed by the rate card)
  chargesStorageTransfer: { iaas: true, reserved: true, paas: true, mixed: true, saas: false, onPrem: false },
  saasMaxUsers: 50,
  burstRatio: 2,
  breakEvenHorizonMonths: 60,

  templates: {
    'college-erp': [5,5,5,5,5,10,30,80,250,450,500,420,300,380,430,350,220,120,90,110,130,90,40,10],
    'food-delivery': [40,20,10,10,10,20,60,120,160,140,180,420,650,600,300,180,200,280,500,750,800,600,300,120]
  }
};