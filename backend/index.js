require("dotenv").config();

const port = 4000;
const express = require("express");
const app = express();
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const { createPasswordHash, isPasswordHash, verifyPassword } = require("./adminPassword");
const { type } = require("os");
const { log } = require("console");

const mongoUri = process.env.MONGODB_URI;
const userJwtSecret = process.env.JWT_SECRET;
const adminCookieName = "shopnimar_admin";
const adminOrigin = process.env.ADMIN_ORIGIN || "http://localhost:5173";
const allowedOrigins = new Set([
    "http://localhost:3000",
    adminOrigin,
    ...(process.env.ALLOWED_ORIGINS || "").split(",").map((origin) => origin.trim()),
].filter(Boolean));

if (!mongoUri || !userJwtSecret || userJwtSecret.length < 32) {
    throw new Error("MONGODB_URI and JWT_SECRET must be set in backend/.env");
}

app.use(express.json());
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
}));
app.use(cookieParser());

// Database Connection With MongoDB
mongoose.connect(mongoUri);

function isAdminAuthConfigured() {
    return Boolean(
        process.env.ADMIN_EMAIL &&
        process.env.ADMIN_EMAIL.trim() &&
        isPasswordHash(process.env.ADMIN_PASSWORD_HASH) &&
        process.env.ADMIN_JWT_SECRET &&
        process.env.ADMIN_JWT_SECRET.trim().length >= 32
    );
}

function requireAdminOrigin(req, res, next) {
    if (req.get("origin") !== adminOrigin) {
        return res.status(403).json({ success: false, error: "Request origin is not allowed." });
    }
    return next();
}

function requireAdmin(req, res, next) {
    if (!isAdminAuthConfigured()) {
        return res.status(503).json({ success: false, error: "Admin authentication is not configured." });
    }

    const token = req.cookies[adminCookieName];
    if (!token) {
        return res.status(401).json({ success: false, error: "Admin authentication is required." });
    }

    try {
        const payload = jwt.verify(token, process.env.ADMIN_JWT_SECRET, {
            audience: "shopnimar-admin",
            issuer: "shopnimar-api",
        });
        if (payload.sub !== "admin") {
            return res.status(401).json({ success: false, error: "Admin authentication is required." });
        }
        return next();
    } catch (error) {
        return res.status(401).json({ success: false, error: "Admin authentication is required." });
    }
}

const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: "Too many login attempts. Please try again later." },
});

// API Creation

app.get("/",(req, res) => {
    res.send("Express App is Running")
})

app.post("/admin/login", requireAdminOrigin, adminLoginLimiter, async (req, res) => {
    if (!isAdminAuthConfigured()) {
        return res.status(503).json({ success: false, error: "Admin authentication is not configured." });
    }

    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
        return res.status(400).json({ success: false, error: "Email and password are required." });
    }

    const emailMatches = email.trim().toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase();
    const passwordMatches = await verifyPassword(password, process.env.ADMIN_PASSWORD_HASH);
    if (!emailMatches || !passwordMatches) {
        return res.status(401).json({ success: false, error: "Invalid email or password." });
    }

    const token = jwt.sign({ sub: "admin" }, process.env.ADMIN_JWT_SECRET, {
        audience: "shopnimar-admin",
        expiresIn: "30m",
        issuer: "shopnimar-api",
    });

    res.cookie(adminCookieName, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 30 * 60 * 1000,
        path: "/",
    });
    return res.json({ success: true });
});

app.get("/admin/session", requireAdminOrigin, requireAdmin, (req, res) => {
    res.json({ success: true });
});

app.post("/admin/logout", requireAdminOrigin, (req, res) => {
    res.clearCookie(adminCookieName, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
    });
    return res.status(204).end();
});

// Image Storage Engine

const storage = multer.diskStorage({
    destination: './upload/images',
    filename:(req,file,cb)=>{
        return cb(null,`${file.fieldname}_${Date.now()}${path.extname(file.originalname)}`)
    }
})

const upload = multer({storage:storage})

// Creating Upload Endpoint for Images
app.use('/images',express.static('upload/images'))

app.post("/upload", requireAdminOrigin, requireAdmin, upload.single('product'),(req,res)=>{
    if (!req.file) {
        return res.status(400).json({ success: false, error: "An image file is required." });
    }
    res.json({
        success:1,
        image_url:`http://localhost:${port}/images/${req.file.filename}`
    })
})

// Schema for Creating Products

const Product = mongoose.model("Product",{
    id:{
        type: Number,
        required:true,
    },
    name:{
        type:String,
        required:true,
    },
    image:{
        type:String,
        required:true,
    },
    category:{
        type:String,
        required:true,
    },
    new_price:{
        type:Number,
        required:true,
    },
    old_price:{
        type:Number,
        required:true,
    },
    date:{
        type:Date,
        default:Date.now,
    },
    available:{
        type:Boolean,
        default:true,
    },
})

app.post('/addproduct',requireAdminOrigin,requireAdmin,async (req,res)=>{
    let products = await Product.find({});
    let id;
    if(products.length>0)
    {
        let last_product_array = products.slice(-1);
        let last_product = last_product_array[0];
        id = last_product.id+1;
    }
    else{
        id=1;
    }
    const product = new Product({
        id:id,
        name:req.body.name,
        image:req.body.image,
        category:req.body.category,
        new_price:req.body.new_price,
        old_price:req.body.old_price,
    });
    console.log(product);
    await product.save();
    console.log("Saved");
    res.json({
        success:true,
        name:req.body.name,
    })
})

// Creating API for Deleting Products
app.post('/removeproduct',requireAdminOrigin,requireAdmin,async (req,res)=>{
    await Product.findOneAndDelete({id:req.body.id});
    console.log("Removed");
    res.json({
        success:true,
        name:req.body.name,
    })
})

// Updating an existing product
app.post('/editproduct',requireAdminOrigin,requireAdmin,async (req,res)=>{
    const { id, name, image, category, new_price, old_price } = req.body || {};
    const productId = Number(id);
    const newPrice = Number(new_price);
    const oldPrice = Number(old_price);

    if (!Number.isInteger(productId) || productId < 1 ||
        typeof name !== 'string' || !name.trim() ||
        typeof image !== 'string' || !image.trim() ||
        typeof category !== 'string' || !category.trim() ||
        new_price === undefined || new_price === null || String(new_price).trim() === '' ||
        old_price === undefined || old_price === null || String(old_price).trim() === '' ||
        !Number.isFinite(newPrice) || newPrice < 0 ||
        !Number.isFinite(oldPrice) || oldPrice < 0) {
        return res.status(400).json({ success: false, error: "Enter a title, picture, category, and valid prices." });
    }

    const product = await Product.findOneAndUpdate(
        { id: productId },
        { name: name.trim(), image: image.trim(), category: category.trim(), new_price: newPrice, old_price: oldPrice },
        { new: true, runValidators: true }
    );

    if (!product) {
        return res.status(404).json({ success: false, error: "Product not found." });
    }

    console.log("Product updated:", product.name);
    return res.json({ success: true, product });
})

// Creating API for getting all products
app.get('/allproducts',async (req,res)=>{
    let products = await Product.find({});
    console.log("All Products Fetched");
    res.send(products);
})

// Schema Creating For User Model

const Users = mongoose.model('Users',{
    name:{
        type:String,
    },
    email:{
        type:String,
        unique:true,
    },
    deliveryAddress:{
        type:String,
        default:'',
        maxlength:500,
    },
    contactNumber:{
        type:String,
        default:'',
        maxlength:30,
    },
    password:{
        type:String,
    },
    authVersion:{
        type:Number,
        default:0,
    },
    cartData:{
        type:Object,
    },
    date:{
        type:Date,
        default:Date.now,
    }
})

// Admin view of registered users; return contact details only, never credentials or cart data.
app.get('/admin/users',requireAdminOrigin,requireAdmin,async (req,res)=>{
    const users = await Users.find({}, { name: 1, email: 1, deliveryAddress: 1, contactNumber: 1, date: 1 })
        .sort({ date: -1 })
        .lean();
    return res.json({ success: true, users });
})

app.patch('/admin/users/:id',requireAdminOrigin,requireAdmin,async (req,res)=>{
    const { name, email, password } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';

    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid user ID." });
    }
    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Enter a valid name and email address." });
    }
    if (password !== undefined && (typeof password !== 'string' || password.length < 8)) {
        return res.status(400).json({ success: false, error: "A new password must be at least 8 characters." });
    }

    try {
        const user = await Users.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }

        user.name = cleanName;
        user.email = cleanEmail;
        if (password !== undefined) {
            user.password = createPasswordHash(password);
            user.authVersion = (user.authVersion || 0) + 1;
        }
        await user.save();

        return res.json({
            success: true,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                deliveryAddress: user.deliveryAddress || '',
                contactNumber: user.contactNumber || '',
                date: user.date,
            },
        });
    } catch (error) {
        if (error && error.code === 11000) {
            return res.status(409).json({ success: false, error: "That email address is already registered." });
        }
        console.error("Admin could not update user:", error);
        return res.status(500).json({ success: false, error: "User could not be updated." });
    }
})

app.delete('/admin/users/:id',requireAdminOrigin,requireAdmin,async (req,res)=>{
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid user ID." });
    }

    try {
        const user = await Users.findByIdAndDelete(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error("Admin could not remove user:", error);
        return res.status(500).json({ success: false, error: "User account could not be removed." });
    }
})

app.get('/admin/users/:id/cart',requireAdminOrigin,requireAdmin,async (req,res)=>{
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid user ID." });
    }

    const user = await Users.findById(req.params.id).select('cartData').lean();
    if (!user) {
        return res.status(404).json({ success: false, error: "User not found." });
    }

    const cart = user.cartData && typeof user.cartData === 'object' ? user.cartData : {};
    const cartEntries = Object.entries(cart)
        .map(([productId, quantity]) => ({ productId: Number(productId), quantity: Number(quantity) }))
        .filter((item) => Number.isInteger(item.productId) && item.productId > 0 && Number.isFinite(item.quantity) && item.quantity > 0);
    const products = await Product.find({ id: { $in: cartEntries.map((item) => item.productId) } })
        .select('id name image new_price')
        .lean();
    const productsById = new Map(products.map((product) => [product.id, product]));
    const items = cartEntries.map(({ productId, quantity }) => {
        const product = productsById.get(productId);
        return {
            productId,
            quantity,
            name: product ? product.name : `Unavailable product #${productId}`,
            image: product ? product.image : '',
            new_price: product ? product.new_price : null,
        };
    });

    return res.json({ success: true, items });
})

app.patch('/admin/users/:id/cart/:productId',requireAdminOrigin,requireAdmin,async (req,res)=>{
    const productId = Number(req.params.productId);
    const { quantity } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid user ID." });
    }
    if (!Number.isInteger(productId) || productId < 1 || !Number.isSafeInteger(quantity) || quantity < 0) {
        return res.status(400).json({ success: false, error: "Enter a whole-number quantity of zero or more." });
    }

    try {
        const user = await Users.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }
        const cart = user.cartData && typeof user.cartData === 'object' ? { ...user.cartData } : {};
        cart[productId] = quantity;
        user.cartData = cart;
        await user.save();
        return res.json({ success: true, productId, quantity });
    } catch (error) {
        console.error("Admin could not update user cart:", error);
        return res.status(500).json({ success: false, error: "Cart item could not be updated." });
    }
})

app.delete('/admin/users/:id/cart/:productId',requireAdminOrigin,requireAdmin,async (req,res)=>{
    const productId = Number(req.params.productId);
    if (!mongoose.isValidObjectId(req.params.id) || !Number.isInteger(productId) || productId < 1) {
        return res.status(400).json({ success: false, error: "Invalid user or product ID." });
    }

    try {
        const user = await Users.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }
        const cart = user.cartData && typeof user.cartData === 'object' ? { ...user.cartData } : {};
        cart[productId] = 0;
        user.cartData = cart;
        await user.save();
        return res.json({ success: true });
    } catch (error) {
        console.error("Admin could not remove item from user cart:", error);
        return res.status(500).json({ success: false, error: "Cart item could not be removed." });
    }
})

app.delete('/admin/users/:id/cart',requireAdminOrigin,requireAdmin,async (req,res)=>{
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid user ID." });
    }

    try {
        const user = await Users.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }
        const cart = user.cartData && typeof user.cartData === 'object' ? { ...user.cartData } : {};
        for (const productId of Object.keys(cart)) cart[productId] = 0;
        user.cartData = cart;
        await user.save();
        return res.json({ success: true });
    } catch (error) {
        console.error("Admin could not clear user cart:", error);
        return res.status(500).json({ success: false, error: "Cart could not be cleared." });
    }
})

function createUserToken(user) {
    return jwt.sign({
        user:{
            id:user.id,
            authVersion:user.authVersion || 0,
        }
    },userJwtSecret);
}

async function verifyUserPassword(password, storedPassword) {
    if (typeof password !== "string" || typeof storedPassword !== "string") {
        return false;
    }
    return isPasswordHash(storedPassword)
        ? verifyPassword(password, storedPassword)
        : password === storedPassword;
}

// Creating Endpoint For Registering the User
app.post('/signup',async (req,res)=>{
    const { username, email, password } = req.body || {};
    if (
        typeof username !== "string" || !username.trim() ||
        typeof email !== "string" || !email.trim() ||
        typeof password !== "string" || password.length < 8
    ) {
        return res.status(400).json({success:false,errors:"Name, email, and a password of at least 8 characters are required."});
    }

    let check = await Users.findOne({email:email.trim()});
    if (check) {
        return res.status(400).json({success:false,errors:"existing user found with same email address"})
    }
    let cart = {};
    for (let i = 0; i < 300; i++) {
        cart[i]=0;
    }
    const user = new Users({
        name:username.trim(),
        email:email.trim(),
        password:createPasswordHash(password),
        cartData:cart,
    })

    await user.save();

    const token = createUserToken(user);
    res.json({success:true,token})
})

// Creating Endpoint for User Login
app.post('/login',async (req,res)=>{
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
        return res.status(400).json({success:false,errors:"Email and password are required."});
    }
    let user = await Users.findOne({email:email.trim()});
    if (user) {
        const passCompare = await verifyUserPassword(password, user.password);
        if (passCompare) {
            if (!isPasswordHash(user.password)) {
                user.password = createPasswordHash(password);
                await user.save();
            }
            const token = createUserToken(user);
            res.json({success:true,token});
        }
        else{
            res.json({success:false,errors:"Wrong Password"})
        }
    }
    else{
        res.json({success:false,errors:"Wrong Email Id"})
    }
})

// Creating Endpoint For New Collection Data
app.get('/newcollections',async (req,res)=>{
    let product = await Product.find({});
    let newcollection = product.slice(1).slice(-8);
    console.log("New Collection Fetched");
    res.send(newcollection);
})

// Creating Endpoint For Popular in Women Section
app.get('/popularinwomen',async (req,res)=>{
    let products = await Product.find({category:"women"})
    let popular_in_women = products.slice(0,4);
    console.log("Popular in women fetched");
    res.send(popular_in_women);
})

// Creating Middleware to Fetch User
    const fetchUser = async (req,res,next)=>{
        const token = req.header('auth-token');
        if (!token) {
            return res.status(401).send({errors:"Please authenticate using valid token."})
        }

        let data;
        try {
            data = jwt.verify(token,userJwtSecret);
        } catch (error) {
            return res.status(401).send({errors:"Please authenticate using a valid token"})
        }
        if (!data.user || !data.user.id) {
            return res.status(401).send({errors:"Please authenticate using a valid token"})
        }
        const user = await Users.findById(data.user.id);
        if (!user || (data.user.authVersion || 0) !== (user.authVersion || 0)) {
            return res.status(401).send({errors:"Please authenticate using a valid token"})
        }
        req.user = { id:user.id };
        return next();
    }

// Creating Endpoint For Viewing and Updating the User Profile
app.get('/profile',fetchUser,async (req,res)=>{
    const user = await Users.findById(req.user.id).select('name email deliveryAddress contactNumber password');
    if (!user) {
        return res.status(404).json({success:false,errors:"User account not found."});
    }
    return res.json({
        success:true,
        profile:{
            name:user.name,
            email:user.email,
            deliveryAddress:user.deliveryAddress || '',
            contactNumber:user.contactNumber || '',
            hasPassword:Boolean(user.password),
        },
    });
})

app.patch('/profile',fetchUser,async (req,res)=>{
    const { name, deliveryAddress, contactNumber, currentPassword, newPassword } = req.body || {};
    if (name === undefined && deliveryAddress === undefined && contactNumber === undefined && currentPassword === undefined && newPassword === undefined) {
        return res.status(400).json({success:false,errors:"Provide a profile field to update."});
    }

    const user = await Users.findById(req.user.id);
    if (!user) {
        return res.status(404).json({success:false,errors:"User account not found."});
    }
    if (name !== undefined) {
        if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
            return res.status(400).json({success:false,errors:"Name must be between 1 and 100 characters."});
        }
        user.name = name.trim();
    }
    if (deliveryAddress !== undefined) {
        if (typeof deliveryAddress !== "string" || deliveryAddress.trim().length > 500) {
            return res.status(400).json({success:false,errors:"Delivery address must be 500 characters or fewer."});
        }
        user.deliveryAddress = deliveryAddress.trim();
    }
    if (contactNumber !== undefined) {
        if (typeof contactNumber !== "string" || contactNumber.trim().length > 30 ||
            (contactNumber.trim() && (!/^[+()\d\s.-]{7,30}$/.test(contactNumber.trim()) ||
                contactNumber.trim().replace(/\D/g, '').length < 7 || contactNumber.trim().replace(/\D/g, '').length > 15))) {
            return res.status(400).json({success:false,errors:"Enter a valid contact number with 7 to 15 digits and common phone characters."});
        }
        user.contactNumber = contactNumber.trim();
    }

    let token;
    if (currentPassword !== undefined || newPassword !== undefined) {
        if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8) {
            return res.status(400).json({success:false,errors:"Enter your current password and a new password of at least 8 characters."});
        }
        if (!await verifyUserPassword(currentPassword, user.password)) {
            return res.status(401).json({success:false,errors:"Current password is incorrect."});
        }
        user.password = createPasswordHash(newPassword);
        user.authVersion = (user.authVersion || 0) + 1;
    }

    await user.save();
    if (newPassword !== undefined) {
        token = createUserToken(user);
    }
    return res.json({
        success:true,
        profile:{name:user.name,email:user.email,deliveryAddress:user.deliveryAddress || '',contactNumber:user.contactNumber || '',hasPassword:Boolean(user.password)},
        ...(token ? {token} : {}),
    });
})

app.delete('/profile',fetchUser,async (req,res)=>{
    const { password } = req.body || {};
    const user = await Users.findById(req.user.id);
    if (!user) {
        return res.status(404).json({success:false,errors:"User account not found."});
    }
    if (!await verifyUserPassword(password, user.password)) {
        return res.status(401).json({success:false,errors:"Password is incorrect."});
    }
    await Users.deleteOne({_id:user._id});
    return res.json({success:true});
})

// Creating Endpoint For Adding Products in CartData
app.post('/addtocart',fetchUser,async (req,res)=>{
    console.log("Added",req.body.itemId);
    let userData = await Users.findOne({_id:req.user.id});
    userData.cartData[req.body.itemId] += 1;
    await Users.findOneAndUpdate({_id:req.user.id},{cartData:userData.cartData});
    res.send("Added")
})

// Creating Endpoint to Remove Product From CartData
app.post('/removefromcart',fetchUser,async (req,res)=>{
    console.log("Removed",req.body.itemId);
    let userData = await Users.findOne({_id:req.user.id});
    if(userData.cartData[req.body.itemId]>0)
    userData.cartData[req.body.itemId] -= 1;
    await Users.findOneAndUpdate({_id:req.user.id},{cartData:userData.cartData});
    res.send("Removed")
})

// Creating Endpoint to get CartData
app.post('/getcart',fetchUser,async (req,res)=>{
    console.log("GetCart");
    let userData = await Users.findOne({_id:req.user.id});
    res.json(userData.cartData);
})

app.listen(port,(error) =>  {
    if(!error){
        console.log("Server Running on Port "+port);
    }
    else
    {
        console.log("Error : "+error);
    }
})
