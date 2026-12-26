import type { User } from '../User'

export interface AuthStateData {
  user: User | null
  returnUrl: string | null
  isAuthChecked: boolean
  isChecking: boolean
}
