import type { Customer } from '@/types'

export const customers: Customer[] = [
  { id: 'cu-001', name: 'Adaeze Okafor', email: 'adaeze.okafor@example.com', phone: '+234 801 234 5678', status: 'active', orderCount: 8, totalSpent: 412500, createdAt: '2026-06-14T10:00:00Z', lastOrderAt: '2026-12-01T14:20:00Z' },
  { id: 'cu-002', name: 'Tunde Balogun', email: 'tunde.balogun@example.com', phone: '+234 802 345 6789', status: 'active', orderCount: 3, totalSpent: 186000, createdAt: '2026-08-02T11:00:00Z', lastOrderAt: '2026-11-24T09:45:00Z' },
  { id: 'cu-003', name: 'Chiamaka Eze', email: 'chiamaka.eze@example.com', phone: '+234 803 456 7890', status: 'active', orderCount: 12, totalSpent: 728400, createdAt: '2026-03-19T08:30:00Z', lastOrderAt: '2026-12-04T16:10:00Z' },
  { id: 'cu-004', name: 'Ibrahim Musa', email: 'ibrahim.musa@example.com', phone: '+234 804 567 8901', status: 'active', orderCount: 5, totalSpent: 297800, createdAt: '2026-07-27T15:00:00Z', lastOrderAt: '2026-11-30T12:00:00Z' },
  { id: 'cu-005', name: 'Funke Adeleke', email: 'funke.adeleke@example.com', phone: '+234 805 678 9012', status: 'active', orderCount: 2, totalSpent: 104000, createdAt: '2026-10-08T09:15:00Z', lastOrderAt: '2026-11-19T18:30:00Z' },
  { id: 'cu-006', name: 'Emeka Nwosu', email: 'emeka.nwosu@example.com', phone: '+234 806 789 0123', status: 'suspended', orderCount: 1, totalSpent: 42500, createdAt: '2026-09-16T13:40:00Z', lastOrderAt: '2026-09-20T10:05:00Z' },
  { id: 'cu-007', name: 'Blessing Okoro', email: 'blessing.okoro@example.com', phone: '+234 807 890 1234', status: 'active', orderCount: 6, totalSpent: 351200, createdAt: '2026-05-11T12:00:00Z', lastOrderAt: '2026-12-05T08:50:00Z' },
  { id: 'cu-008', name: 'Yusuf Abdullahi', email: 'yusuf.abdullahi@example.com', phone: '+234 808 901 2345', status: 'active', orderCount: 4, totalSpent: 168700, createdAt: '2026-08-29T17:20:00Z', lastOrderAt: '2026-11-27T11:15:00Z' },
]

export const customerById = (id: string) => customers.find((c) => c.id === id)
