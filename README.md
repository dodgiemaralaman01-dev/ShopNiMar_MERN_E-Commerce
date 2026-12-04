# Shop Ni Mar

Shop Ni Mar is a MERN-stack e-commerce website for browsing thrift clothing for men, women, and kids. Customers can explore product collections, view product details, and manage items in a shopping cart.

## Customer features

- Create an account and sign in with an email address and password.
- Reveal or hide passwords on the login and sign-up forms.
- View a profile with the account name and email address. The password is shown only as a masked indicator and is never displayed in plain text.
- Update the account name, delivery address, or contact number. Delivery addresses support up to 500 characters; contact numbers accept common international formatting.
- Change the password. Changing a password requires the current password and signs out other active sessions.
- Permanently delete the account after confirming the password. The associated saved cart is deleted with the account.
- Browse men's, women's, and kids' clothing, featured collections, and popular products.

## Admin features

The separate admin application provides a protected admin login and management pages for products and registered users.

- Add products, upload product images, and edit or remove products. Product edits update the database, including the picture, title, old price, new price, and category.
- View registered users' names, email addresses, delivery addresses, contact numbers, and registration dates. The list can be refreshed and scrolls within the admin page.
- Edit a user's name and email, set a new password, or remove the account. Passwords are never revealed; the new password is hashed, and setting one signs out the user's active sessions.
- View each user's cart, edit item quantities, remove individual items, or clear the cart. The cart view shows current product prices and a total for available products.

## Security

Passwords are stored as hashes rather than plain text. Existing accounts with legacy plain-text passwords are upgraded to hashed passwords after a successful login. Profile and account-management actions require an authenticated customer session.

Admin APIs require an authenticated admin session and an allowed admin origin. User listing responses exclude passwords and cart contents; cart information is returned only by the protected cart-management endpoints.

## Technology

- MongoDB for product and customer data
- Express and Node.js for the API
- React for the customer storefront
- A separate React-based admin application for catalogue management

## Project author

Dodgie Mar U. Alaman

BSIT-MWA · CTINASSL - Information Assurance and Security · INF 241
