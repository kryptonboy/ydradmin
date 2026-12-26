import type { User } from '../User'

export interface AuthStateData {
  user: User | null
  returnUrl: string | null
  isAuthChecked: boolean
  isChecking: boolean
  /** Session impossible à vérifier (panne, réseau) : elle est peut-être toujours ouverte. */
  sessionError: string | null
}
