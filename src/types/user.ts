// decide-api/src/types/user.ts

export type UserRole     = 'user' | 'admin'
export type UserProvider = 'credentials' | 'google'

export interface User {
  id:            string
  email:         string
  google_sub:    string | null
  password_hash: string | null
  display_name:  string | null
  avatar_url:    string | null
  provider:      UserProvider
  role:          UserRole
  reset_token:   string | null
  reset_expires: Date | null
  email_verified_at: Date | null
  email_verification_token: string | null
  email_verification_expires: Date | null
  created_at:    Date
}

// Shape returned to the client — never includes password_hash or reset fields
export interface PublicUser {
  id:           string
  email:        string
  display_name: string | null
  avatar_url:   string | null
  provider:     UserProvider
  role:         UserRole
  created_at:   string
}

export interface RegisterInput {
  email:        string
  password:     string
  display_name?: string
}

export type ReviewStatus = 'approved' | 'pending' | 'rejected'

export interface Review {
  id:          string
  phone_id:    number
  user_id:     string
  rating:      number
  title:       string | null
  comment:     string
  pros:        string | null
  cons:        string | null
  status:      ReviewStatus
  is_flagged:  boolean
  created_at:  Date
  // joined
  user_display_name?: string | null
  user_avatar_url?:   string | null
}

// CreateReviewInput is defined in validators/reviewValidator.ts
// and re-exported from types/index.ts — do not redefine here.
