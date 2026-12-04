import './Admin.css'
import Sidebar from '../../Components/Sidebar/Sidebar.jsx'
import { Navigate, Route, Routes } from 'react-router-dom'
import AddProduct from '../../Components/AddProduct/AddProduct.jsx'
import ListProduct from '../../Components/ListProduct/ListProduct.jsx'
import Users from '../../Components/Users/Users.jsx'

const Admin = () => {
  return (
    <div className='admin'>
        <Sidebar/>
        <Routes>
            <Route path='/' element={<Navigate to='/addproduct' replace/>}/>
            <Route path='/addproduct' element={<AddProduct/>}/>
            <Route path='/listproduct' element={<ListProduct/>}/>
            <Route path='/users' element={<Users/>}/>
        </Routes>
    </div>
  )
}

export default Admin
