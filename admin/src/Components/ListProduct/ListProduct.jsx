import { useEffect, useState } from 'react'
import './ListProduct.css'
import cross_icon from '../../assets/cross_icon.png'
import { adminFetch } from '../../api'

const emptyEditData = { name: '', image: '', category: 'women', new_price: '', old_price: '' }

const readApiJson = async (response) => {
  const body = await response.text()
  try {
    return JSON.parse(body)
  } catch {
    const contentType = response.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      throw new Error('The API returned a webpage instead of JSON. Check VITE_API_URL and restart the backend so it loads the /editproduct route.')
    }
    throw new Error('The API returned an invalid response.')
  }
}

const ListProduct = () => {

    const [allproducts,setAllProducts] = useState([]);
    const [error,setError] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [editData, setEditData] = useState(emptyEditData);
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      if (!imageFile) {
        setImagePreview('')
        return undefined
      }
      const previewUrl = URL.createObjectURL(imageFile)
      setImagePreview(previewUrl)
      return () => URL.revokeObjectURL(previewUrl)
    }, [imageFile])

    const requestProducts = () => adminFetch('/allproducts').then((response) => {
      if (!response.ok) {
        throw new Error('Products could not be loaded.')
      }
      return response.json()
    })

    const fetchInfo = async () => {
      try {
        setAllProducts(await requestProducts())
        setError('')
      } catch {
        setError('Products could not be loaded. Please try again.')
      }
    }

    useEffect(()=>{
      let active = true
      requestProducts()
        .then((products) => {
          if (active) {
            setAllProducts(products)
            setError('')
          }
        })
        .catch(() => {
          if (active) {
            setError('Products could not be loaded. Please try again.')
          }
        })
      return () => { active = false }
    },[])

    const remove_product = async (id)=>{
      try {
        const response = await adminFetch('/removeproduct',{
          method:'POST',
          headers:{
            Accept:'application/json',
            'Content-Type':'application/json',
          },
          body:JSON.stringify({id:id})
        })
        if (!response.ok) {
          throw new Error('Product could not be removed.')
        }
        await fetchInfo()
      } catch {
        setError('Product could not be removed. Please try again.')
      }
    }

    const startEdit = (product) => {
      setEditingId(product.id)
      setEditData({
        name: product.name,
        image: product.image,
        category: product.category,
        new_price: product.new_price,
        old_price: product.old_price,
      })
      setImageFile(null)
      setError('')
    }

    const cancelEdit = () => {
      setEditingId(null)
      setEditData(emptyEditData)
      setImageFile(null)
    }

    const saveEdit = async (id) => {
      setSaving(true)
      setError('')
      try {
        let image = editData.image
        if (imageFile) {
          const formData = new FormData()
          formData.append('product', imageFile)
          const uploadResponse = await adminFetch('/upload', { method: 'POST', body: formData })
          const uploadData = await readApiJson(uploadResponse)
          if (!uploadResponse.ok || !uploadData.success) {
            throw new Error(uploadData.error || 'Product picture could not be uploaded.')
          }
          image = uploadData.image_url
        }

        const response = await adminFetch('/editproduct', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...editData, id, image }),
        })
        const result = await readApiJson(response)
        if (!response.ok || !result.success) {
          throw new Error(result.error || 'Product could not be updated.')
        }
        setEditingId(null)
        setEditData(emptyEditData)
        setImageFile(null)
        await fetchInfo()
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : 'Product could not be updated. Please try again.')
      } finally {
        setSaving(false)
      }
    }

    const updateField = (event) => {
      const { name, value } = event.target
      setEditData((current) => ({ ...current, [name]: value }))
    }

  return (
    <div className='list-product'>
        <h1>All Products List</h1>
        {error && <p className="listproduct-error" role="alert">{error}</p>}
        <div className="listproduct-table-scroll">
          <div className="listproduct-table">
            <div className="listproduct-format-main listproduct-table-header">
              <span>Picture</span><span>Title</span><span>Old Price</span><span>New Price</span><span>Category</span><span>Actions</span>
            </div>
            <div className="listproduct-allproducts">
              {allproducts.map((product) => {
                const isEditing = editingId === product.id
                return (
                  <div key={product.id} className={`listproduct-format-main listproduct-format${isEditing ? ' listproduct-format-editing' : ''}`}>
                    <div className="listproduct-picture-cell">
                      <img src={imagePreview && isEditing ? imagePreview : product.image} alt={product.name} className="listproduct-product-icon" />
                      {isEditing && <label className="listproduct-image-button">Choose picture<input type="file" accept="image/*" onChange={(event) => setImageFile(event.target.files?.[0] || null)} /></label>}
                    </div>
                    {isEditing ? <input className="listproduct-edit-input" aria-label="Product title" name="name" value={editData.name} onChange={updateField} required /> : <span className="listproduct-value">{product.name}</span>}
                    {isEditing ? <input className="listproduct-edit-input" aria-label="Old price" type="number" min="0" step="0.01" name="old_price" value={editData.old_price} onChange={updateField} required /> : <span className="listproduct-value">${product.old_price}</span>}
                    {isEditing ? <input className="listproduct-edit-input" aria-label="New price" type="number" min="0" step="0.01" name="new_price" value={editData.new_price} onChange={updateField} required /> : <span className="listproduct-value">${product.new_price}</span>}
                    {isEditing ? <select className="listproduct-edit-input" aria-label="Category" name="category" value={editData.category} onChange={updateField}><option value="women">Women</option><option value="men">Men</option><option value="kid">Kid</option></select> : <span className="listproduct-value">{product.category}</span>}
                    <div className="listproduct-actions">
                      {isEditing ? <>
                        <button type="button" className="listproduct-button listproduct-button-save" disabled={saving} onClick={() => saveEdit(product.id)}>{saving ? 'Saving…' : 'Save'}</button>
                        <button type="button" className="listproduct-button listproduct-button-cancel" disabled={saving} onClick={cancelEdit}>Cancel</button>
                      </> : <>
                        <button type="button" className="listproduct-button listproduct-button-edit" onClick={() => startEdit(product)}>Edit</button>
                        <button type="button" className="listproduct-remove-button" onClick={() => remove_product(product.id)} aria-label={`Remove ${product.name}`}><img src={cross_icon} alt="" /></button>
                      </>}
                    </div>
                  </div>
                )
              })}
              {allproducts.length === 0 && <p className="listproduct-empty">No products to display.</p>}
            </div>
          </div>
        </div>
    </div>
  )
}

export default ListProduct
