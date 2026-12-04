import { Fragment, useEffect, useState } from 'react'
import './Users.css'
import { adminFetch } from '../../api'

const UserPasswordInput = ({ value, onChange }) => {
  const [visible, setVisible] = useState(false)

  return (
    <div className="users-password-field">
      <input
        aria-label="New password (optional)"
        name="password"
        type={visible ? 'text' : 'password'}
        autoComplete="new-password"
        minLength="8"
        placeholder="New password (optional)"
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        className="users-password-toggle"
        aria-label={`${visible ? 'Hide' : 'Show'} new password`}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {visible
            ? <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="3" /></>
            : <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.5 0 9 7 9 7a14.8 14.8 0 0 1-3.1 3.8" /><path d="M6.2 6.2C3.9 7.8 3 12 3 12s3.5 7 9 7a9.7 9.7 0 0 0 3-.5" /></>}
        </svg>
      </button>
    </div>
  )
}

const Users = () => {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editData, setEditData] = useState({ name: '', email: '', password: '' })
  const [busyId, setBusyId] = useState(null)
  const [expandedCartId, setExpandedCartId] = useState(null)
  const [cartItems, setCartItems] = useState([])
  const [cartDrafts, setCartDrafts] = useState({})
  const [cartLoading, setCartLoading] = useState(false)
  const [cartBusyKey, setCartBusyKey] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)

    adminFetch('/admin/users', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok || !result.success) {
          throw new Error(result.error || 'Users could not be loaded.')
        }
        if (active) {
          setUsers(result.users)
          setError('')
        }
      })
      .catch(() => {
        if (active) setError('Users could not be loaded. Please try again.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [reloadVersion])

  useEffect(() => {
    const refreshWhenFocused = () => setReloadVersion((version) => version + 1)
    window.addEventListener('focus', refreshWhenFocused)
    return () => window.removeEventListener('focus', refreshWhenFocused)
  }, [])

  const startEdit = (user) => {
    setEditingId(user._id)
    setEditData({ name: user.name || '', email: user.email || '', password: '' })
    setError('')
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditData({ name: '', email: '', password: '' })
  }

  const saveUser = async (userId) => {
    setBusyId(userId)
    setError('')
    try {
      const body = { name: editData.name, email: editData.email }
      if (editData.password) body.password = editData.password

      const response = await adminFetch(`/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'User could not be updated.')
      }
      setUsers((current) => current.map((user) => user._id === userId ? result.user : user))
      cancelEdit()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'User could not be updated. Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  const removeUser = async (user) => {
    if (!window.confirm(`Remove the account for ${user.name || user.email}? This cannot be undone.`)) return

    setBusyId(user._id)
    setError('')
    try {
      const response = await adminFetch(`/admin/users/${user._id}`, { method: 'DELETE', headers: { Accept: 'application/json' } })
      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'User account could not be removed.')
      }
      setUsers((current) => current.filter((item) => item._id !== user._id))
      if (editingId === user._id) cancelEdit()
      if (expandedCartId === user._id) setExpandedCartId(null)
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'User account could not be removed. Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  const toggleCart = async (user) => {
    if (expandedCartId === user._id) {
      setExpandedCartId(null)
      setCartItems([])
      return
    }

    setExpandedCartId(user._id)
    setCartItems([])
    setCartDrafts({})
    setCartLoading(true)
    setError('')
    try {
      const response = await adminFetch(`/admin/users/${user._id}/cart`)
      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'User cart could not be loaded.')
      }
      setCartItems(result.items)
      setCartDrafts(Object.fromEntries(result.items.map((item) => [item.productId, String(item.quantity)])))
    } catch (cartError) {
      setError(cartError instanceof Error ? cartError.message : 'User cart could not be loaded.')
      setExpandedCartId(null)
    } finally {
      setCartLoading(false)
    }
  }

  const saveCartQuantity = async (userId, productId) => {
    const quantity = Number(cartDrafts[productId])
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      setError('Cart quantities must be whole numbers of zero or more.')
      return
    }

    const busyKey = `${userId}-${productId}`
    setCartBusyKey(busyKey)
    setError('')
    try {
      const response = await adminFetch(`/admin/users/${userId}/cart/${productId}`, {
        method: 'PATCH',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity }),
      })
      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Cart quantity could not be updated.')
      }
      if (quantity === 0) {
        setCartItems((current) => current.filter((item) => item.productId !== productId))
      } else {
        setCartItems((current) => current.map((item) => item.productId === productId ? { ...item, quantity } : item))
      }
    } catch (cartError) {
      setError(cartError instanceof Error ? cartError.message : 'Cart quantity could not be updated.')
    } finally {
      setCartBusyKey('')
    }
  }

  const removeCartItem = async (userId, productId) => {
    const busyKey = `${userId}-${productId}`
    setCartBusyKey(busyKey)
    setError('')
    try {
      const response = await adminFetch(`/admin/users/${userId}/cart/${productId}`, { method: 'DELETE', headers: { Accept: 'application/json' } })
      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Cart item could not be removed.')
      }
      setCartItems((current) => current.filter((item) => item.productId !== productId))
    } catch (cartError) {
      setError(cartError instanceof Error ? cartError.message : 'Cart item could not be removed.')
    } finally {
      setCartBusyKey('')
    }
  }

  const clearCart = async (user) => {
    if (!window.confirm(`Clear the entire cart for ${user.name || user.email}?`)) return

    setCartBusyKey(user._id)
    setError('')
    try {
      const response = await adminFetch(`/admin/users/${user._id}/cart`, { method: 'DELETE', headers: { Accept: 'application/json' } })
      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Cart could not be cleared.')
      }
      setCartItems([])
      setCartDrafts({})
    } catch (cartError) {
      setError(cartError instanceof Error ? cartError.message : 'Cart could not be cleared.')
    } finally {
      setCartBusyKey('')
    }
  }

  const updateField = (event) => {
    const { name, value } = event.target
    setEditData((current) => ({ ...current, [name]: value }))
  }

  const cartTotal = cartItems.reduce((total, item) => (
    total + (Number.isFinite(item.new_price) ? item.new_price * item.quantity : 0)
  ), 0)
  const hasUnavailableCartItems = cartItems.some((item) => item.new_price === null)

  return (
    <section className="users-page">
      <header className="users-page-header">
        <h1>Registered Users</h1>
        <button type="button" className="users-button users-refresh" disabled={loading} onClick={() => setReloadVersion((version) => version + 1)}>Refresh</button>
      </header>
      {error && <p className="users-message users-error" role="alert">{error}</p>}
      {loading ? <p className="users-message">Loading users...</p> : (
        <div className="users-table-scroll">
          <table className="users-table">
            <thead>
              <tr><th>Name</th><th>Email/Change Password</th><th>Delivery Address</th><th>Contact Number</th><th>Joined</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const isEditing = editingId === user._id
                const isBusy = busyId === user._id
                return (
                  <Fragment key={user._id}>
                    <tr>
                      <td>{isEditing ? <div className="users-edit-fields">
                        <input aria-label="User name" name="name" value={editData.name} onChange={updateField} />
                        <UserPasswordInput value={editData.password} onChange={updateField} />
                      </div> : user.name || '-'}</td>
                      <td>{isEditing ? <input aria-label="User email" name="email" type="email" value={editData.email} onChange={updateField} /> : user.email || '-'}</td>
                      <td className="users-address-cell">{user.deliveryAddress || '-'}</td>
                      <td className="users-contact-cell">{user.contactNumber || '-'}</td>
                      <td>{user.date ? new Date(user.date).toLocaleDateString() : '-'}</td>
                      <td className="users-actions">
                        <div className="users-action-buttons">
                          {isEditing ? <>
                            <button type="button" className="users-button users-save" disabled={isBusy} onClick={() => saveUser(user._id)}>{isBusy ? 'Saving…' : 'Save'}</button>
                            <button type="button" className="users-button users-cancel" disabled={isBusy} onClick={cancelEdit}>Cancel</button>
                          </> : <>
                            <button type="button" className="users-button users-edit" disabled={isBusy} onClick={() => startEdit(user)}>Edit</button>
                            <button type="button" className="users-button users-delete" disabled={isBusy} onClick={() => removeUser(user)}>Remove</button>
                            <button type="button" className="users-button users-cart-button" disabled={isBusy} onClick={() => toggleCart(user)}>{expandedCartId === user._id ? 'Hide Cart' : 'View Cart'}</button>
                          </>}
                        </div>
                      </td>
                    </tr>
                    {expandedCartId === user._id && <tr className="users-cart-row"><td colSpan="6">
                      <div className="users-cart-panel">
                        <div className="users-cart-heading">
                          <h2>{user.name || user.email}'s Cart</h2>
                          <button type="button" className="users-button users-delete" disabled={cartLoading || Boolean(cartBusyKey) || cartItems.length === 0} onClick={() => clearCart(user)}>Clear Cart</button>
                        </div>
                        {cartLoading ? <p className="users-message">Loading cart...</p> : cartItems.length === 0 ? <p className="users-message">This cart is empty.</p> : (
                          <div className="users-cart-items">
                            {cartItems.map((item) => {
                              const busyKey = `${user._id}-${item.productId}`
                              const itemBusy = cartBusyKey === busyKey
                              return <div className="users-cart-item" key={item.productId}>
                                {item.image ? <img src={item.image} alt="" className="users-cart-image" /> : <div className="users-cart-image users-cart-placeholder">—</div>}
                                <span className="users-cart-name">{item.name}</span>
                                <span className="users-cart-price">{item.new_price === null ? 'Unavailable' : `$${item.new_price}`}</span>
                                <label className="users-cart-quantity">Qty <input aria-label={`Quantity for ${item.name}`} type="number" min="0" step="1" value={cartDrafts[item.productId] ?? item.quantity} onChange={(event) => setCartDrafts((current) => ({ ...current, [item.productId]: event.target.value }))} /></label>
                                <div className="users-cart-actions">
                                  <button type="button" className="users-button users-save" disabled={itemBusy} onClick={() => saveCartQuantity(user._id, item.productId)}>Save</button>
                                  <button type="button" className="users-button users-delete" disabled={itemBusy} onClick={() => removeCartItem(user._id, item.productId)}>Remove</button>
                                </div>
                              </div>
                            })}
                          </div>
                        )}
                        {!cartLoading && <div className="users-cart-total">
                          {hasUnavailableCartItems && <span>Unavailable products are excluded.</span>}
                          <strong>Total: ${cartTotal.toFixed(2)}</strong>
                        </div>}
                      </div>
                    </td></tr>}
                  </Fragment>
                )
              })}
              {users.length === 0 && !error && <tr><td className="users-empty" colSpan="6">No registered users yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default Users
