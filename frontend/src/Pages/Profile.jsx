import React, { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import './CSS/Profile.css'

const API_URL = 'http://localhost:4000/profile'

const readApiResponse = async (response, fallbackMessage) => {
  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('The profile API returned an invalid response. Restart the backend server and try again.')
  }
  if (!response.ok) {
    throw new Error(data.errors || fallbackMessage)
  }
  return data
}

const PasswordField = ({ id, label, value, onChange, autoComplete, minLength }) => {
  const [visible, setVisible] = useState(false)
  return <>
    <label htmlFor={id}>{label}</label>
    <div className="profile-password-field">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        minLength={minLength}
        required
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        className="profile-password-toggle"
        aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {visible
            ? <><path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z" /><circle cx="12" cy="12" r="3" /></>
            : <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.5 0 9 7 9 7a14.8 14.8 0 0 1-3.1 3.8" /><path d="M6.2 6.2C3.9 7.8 3 12 3 12s3.5 7 9 7a9.7 9.7 0 0 0 3-.5" /></>}
        </svg>
      </button>
    </div>
  </>
}

const Profile = () => {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [name, setName] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const token = localStorage.getItem('auth-token')

  useEffect(() => {
    if (!token) {
      return
    }

    fetch(API_URL, { headers: { 'auth-token': token } })
      .then((response) => readApiResponse(response, 'Unable to load your profile.'))
      .then((data) => {
        setProfile(data.profile)
        setName(data.profile.name)
        setDeliveryAddress(data.profile.deliveryAddress || '')
        setContactNumber(data.profile.contactNumber || '')
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [token])

  const updateProfile = async (updates, successMessage) => {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch(API_URL, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'auth-token': token,
        },
        body: JSON.stringify(updates),
      })
      const data = await readApiResponse(response, 'Unable to update your profile.')
      setProfile(data.profile)
      setName(data.profile.name)
      setDeliveryAddress(data.profile.deliveryAddress || '')
      setContactNumber(data.profile.contactNumber || '')
      if (data.token) {
        localStorage.setItem('auth-token', data.token)
      }
      setMessage(successMessage)
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setSaving(false)
    }
  }

  const saveName = async (event) => {
    event.preventDefault()
    await updateProfile({ name }, 'Name updated.')
  }

  const saveDeliveryAddress = async (event) => {
    event.preventDefault()
    await updateProfile({ deliveryAddress }, 'Delivery address updated.')
  }

  const saveContactNumber = async (event) => {
    event.preventDefault()
    await updateProfile({ contactNumber }, 'Contact number updated.')
  }

  const savePassword = async (event) => {
    event.preventDefault()
    const updated = await updateProfile(
      { currentPassword, newPassword },
      'Password updated. Other active sessions have been signed out.'
    )
    if (updated) {
      setCurrentPassword('')
      setNewPassword('')
    }
  }

  const deleteAccount = async (event) => {
    event.preventDefault()
    if (!window.confirm('Are you sure you want to permanently delete your account? This cannot be undone.')) {
      return
    }

    setSaving(true)
    setError('')
    try {
      const response = await fetch(API_URL, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'auth-token': token,
        },
        body: JSON.stringify({ password: deletePassword }),
      })
      await readApiResponse(response, 'Unable to delete your account.')
      localStorage.removeItem('auth-token')
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return (
    <main className="profile-page">
      <section className="profile-card">
        <header className="profile-header">
          <div className="profile-avatar" aria-hidden="true">
            {name.trim().charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="profile-heading">
            <p className="profile-eyebrow">ACCOUNT</p>
            <h1>Profile settings</h1>
            <p className="profile-subtitle">Manage your personal information and security.</p>
          </div>
        </header>
        {loading ? <p>Loading profile...</p> : null}
        {error ? <p className="profile-message profile-error" role="alert">{error}</p> : null}
        {message ? <p className="profile-message profile-success" role="status">{message}</p> : null}

        {profile ? <>
          <h2 className="profile-section-title">Personal details</h2>
          <div className="profile-details">
            <div>
              <span>Email</span>
              <strong>{profile.email}</strong>
            </div>
            <div>
              <span>Password</span>
              <strong aria-label="Password is hidden">••••••••</strong>
              <small>Your password is never displayed. You can set a new one below.</small>
            </div>
          </div>

          <form className="profile-form" onSubmit={saveName}>
            <h2>Update name</h2>
            <label htmlFor="profile-name">Name</label>
            <input
              id="profile-name"
              maxLength="100"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <button type="submit" disabled={saving}>Save name</button>
          </form>

          <form className="profile-form" onSubmit={saveDeliveryAddress}>
            <h2>Delivery address</h2>
            <label htmlFor="profile-delivery-address">Address</label>
            <textarea
              id="profile-delivery-address"
              maxLength="500"
              rows="4"
              placeholder="Street, unit, city, region, and postal code"
              value={deliveryAddress}
              onChange={(event) => setDeliveryAddress(event.target.value)}
            />
            <small className="profile-address-hint">Up to 500 characters. You can leave this blank or update it anytime.</small>
            <button type="submit" disabled={saving}>Save delivery address</button>
          </form>

          <form className="profile-form" onSubmit={saveContactNumber}>
            <h2>Contact number</h2>
            <label htmlFor="profile-contact-number">Phone</label>
            <input
              id="profile-contact-number"
              type="tel"
              autoComplete="tel"
              maxLength="30"
              pattern="[+()0-9 .-]{7,30}"
              placeholder="e.g. +63 912 345 6789"
              value={contactNumber}
              onChange={(event) => setContactNumber(event.target.value)}
            />
            <small className="profile-address-hint">Use 7 to 15 digits. You can leave this blank or update it anytime.</small>
            <button type="submit" disabled={saving}>Save contact number</button>
          </form>

          <form className="profile-form" onSubmit={savePassword}>
            <h2>Change password</h2>
            <PasswordField id="current-password" label="Current password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
            <PasswordField id="new-password" label="New password" autoComplete="new-password" minLength="8" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
            <button type="submit" disabled={saving}>Update password</button>
          </form>

          <form className="profile-form profile-delete" onSubmit={deleteAccount}>
            <h2>Delete account</h2>
            <p>This permanently removes your account and saved cart.</p>
            <PasswordField id="delete-password" label="Confirm with your password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
            <button type="submit" disabled={saving}>Delete my account</button>
          </form>
        </> : null}
      </section>
    </main>
  )
}

export default Profile
