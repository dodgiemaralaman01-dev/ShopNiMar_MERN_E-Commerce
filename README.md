# Shop Ni Mar

Shop Ni Mar is a MERN-stack e-commerce website for browsing thrift clothing for men, women, and kids. Customers can explore product collections, view product details, and manage items in a shopping cart.

## Customer features

- Create an account and sign in with an email address and password.
- Reveal or hide passwords on the login and sign-up forms.
- View a profile with the account name and email address. The password is shown only as a masked indicator and is never displayed in plain text.
- Update the account name or change the password. Changing a password requires the current password and signs out other active sessions.
- Permanently delete the account after confirming the password. The associated saved cart is deleted with the account.
- Browse men's, women's, and kids' clothing, featured collections, and popular products.

## Admin features

The separate admin application provides a protected admin login and product management tools. Administrators can add products, set their details and prices, upload product images, and remove products.

## Security

Passwords are stored as hashes rather than plain text. Existing accounts with legacy plain-text passwords are upgraded to hashed passwords after a successful login. Profile and account-management actions require an authenticated customer session.

## Technology

- MongoDB for product and customer data
- Express and Node.js for the API
- React for the customer storefront
- A separate React-based admin application for catalogue management

## Project author

Dodgie Mar U. Alaman

BSIT-MWA · CTINASSL - Information Assurance and Security · INF 241
