import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
import { template as bookingConfirmation } from './booking-confirmation'
import { template as bookingReminder } from './booking-reminder'
import { template as bookingUpdate } from './booking-update'
import { template as patientDocument } from './patient-document'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'patient-document': patientDocument,
  'booking-confirmation': bookingConfirmation,
  'booking-reminder': bookingReminder,
  'booking-update': bookingUpdate,
}
