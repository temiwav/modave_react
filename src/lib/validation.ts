import type { Address } from '@/types'

/** Checkout form values — mirrors the future createOrder input shape. */
export interface CheckoutValues {
  name: string
  email: string
  phone: string
  deliveryMethod: 'standard' | 'express' | 'pickup'
  paymentMethod: string
  fullName: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  couponCode: string
  notes: string
}

export type CheckoutField = keyof CheckoutValues
export type CheckoutErrors = Partial<Record<CheckoutField, string>>

export const emptyCheckoutValues: CheckoutValues = {
  name: '',
  email: '',
  phone: '',
  deliveryMethod: 'standard',
  paymentMethod: 'paystack',
  fullName: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'Nigeria',
  couponCode: '',
  notes: '',
}

export const normalisePhone = (phone: string) => phone.replace(/[\s()-]/g, '')

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

export function validateCheckout(values: CheckoutValues): CheckoutErrors {
  const errors: CheckoutErrors = {}
  if (!values.name.trim()) errors.name = 'Enter your full name.'
  if (!isEmail(values.email)) errors.email = 'Enter a valid email address.'
  if (normalisePhone(values.phone).length < 7) errors.phone = 'Enter a valid phone number.'
  if (!values.paymentMethod) errors.paymentMethod = 'Select a payment method.'
  if (values.deliveryMethod !== 'pickup') {
    if (!values.fullName.trim()) errors.fullName = 'Enter the recipient name.'
    if (!values.addressLine1.trim()) errors.addressLine1 = 'Enter a street address.'
    if (!values.city.trim()) errors.city = 'Enter a city.'
    if (!values.state.trim()) errors.state = 'Select a state.'
  }
  return errors
}

export function checkoutAddress(values: CheckoutValues): Address {
  return {
    fullName: values.fullName.trim() || values.name.trim(),
    phone: values.phone.trim(),
    line1: values.addressLine1.trim(),
    line2: values.addressLine2.trim(),
    city: values.city.trim(),
    state: values.state,
    postalCode: values.postalCode.trim(),
    country: values.country,
    isDefault: true,
  }
}

export function validateEmailField(email: string): string | null {
  if (!email.trim()) return 'Email is required.'
  if (!isEmail(email)) return 'Enter a valid email address.'
  return null
}

export function validatePassword(password: string, min = 6): string | null {
  if (!password) return 'Password is required.'
  if (password.length < min) return `Use at least ${min} characters.`
  return null
}
