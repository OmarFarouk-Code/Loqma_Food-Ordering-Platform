<div align="center">

# 🍽️ Loqma

### *Skip the cooking, we've got your back.*

**A full-stack food ordering and delivery platform connecting hungry customers, restaurant owners, delivery drivers and platform admins, in one system.**

<br/>

![Java](https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

[Features](#-features) · [Walkthrough](#-walkthrough) · [How it works](#-how-it-works) · [Run it locally](#-run-it-locally) · [Project structure](#-project-structure) · [Team](#-the-team) · [Contributing](#-contributing)

<br/>

<img src="docs/screenshots/customer-home.jpg" alt="Loqma customer home page" width="92%"/>

</div>

---

## ✨ Features

Loqma has **four connected apps** sharing one backend. An order placed by a customer shows up for the restaurant, gets picked up by a driver, and is monitored by an admin.

<table>
<tr>
<td width="50%" valign="top">

### 🛍️ Customers
- Browse restaurants by cuisine, search by restaurant **or dish**, see live **open/closed** state and delivery range
- Menus with categories, **deals and discounts**
- Smart cart that keeps to one restaurant at a time
- Checkout with saved addresses (**pinned on a map**), cash or card, delivery instructions
- **Coupons** and a **points / rewards** system (1 point per EGP 10 spent, redeem for a discount or free delivery)
- **Order tracking**, order history and **cancel while still pending**
- **Reviews** for the restaurant and the driver
- **Favourites** and notifications

</td>
<td width="50%" valign="top">

### 🏪 Restaurant owners
- **Order feed**: accept, decline (with a reason), mark ready
- Full **menu and inventory** management: categories, photos, prices, discounts, stock toggle
- One-click **open / closed** switch plus weekly **operating hours**
- Restaurant profile and delivery settings
- Order history

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🛵 Drivers
- Go **online / offline** and see **available orders** ready for pickup
- Step-by-step **active delivery** flow: picked up → on the way → delivered
- Pickup and drop-off details with navigation and call shortcuts
- Cash-on-delivery amount shown clearly
- **Earnings** and **ratings** overview

</td>
<td width="50%" valign="top">

### 🛡️ Admins
- **Dashboard**: orders, revenue, active drivers, top restaurants and cuisines
- **Approvals queue** for new restaurants and drivers (approve, or reject with a reason; limited re-applications)
- **Order monitor** across the whole platform
- **Coupon management**: create, edit, activate, deactivate
- User management

</td>
</tr>
</table>

---

## 📸 Walkthrough

### 🔐 Sign up and log in
One registration flow for every role. Restaurants and drivers wait for admin approval before they can sign in.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/auth-login.jpg" alt="Login page"/></td>
<td width="50%"><img src="docs/screenshots/auth-register.jpg" alt="Register page"/></td>
</tr>
</table>

### 🛍️ The customer journey

**1. Find something to eat.** Browse by cuisine, search, and filter. Restaurants outside your delivery range are greyed out.

<img src="docs/screenshots/customer-restaurants.jpg" alt="Restaurant list" width="92%"/>

**2. Pick your meal.** Menus, ratings, deals, delivery fee and minimum order at a glance.

<img src="docs/screenshots/customer-restaurant.jpg" alt="Restaurant page with menu" width="92%"/>

**3. Review the cart and check out.** See fees, tax and the points you will earn, then pay by cash or card to a saved address.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/customer-cart.jpg" alt="Cart"/></td>
<td width="50%"><img src="docs/screenshots/customer-checkout.jpg" alt="Checkout"/></td>
</tr>
</table>

**4. Track every order.** Active and past orders in one place, with tracking, cancel and reviews.

<img src="docs/screenshots/customer-orders.jpg" alt="Order history and tracking" width="92%"/>

**5. Earn rewards.** Points, coupons and today's deals live on the Promotions page. Your profile keeps addresses, favourites and notifications.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/customer-promotions.jpg" alt="Promotions and points"/></td>
<td width="50%"><img src="docs/screenshots/customer-profile.jpg" alt="Profile"/></td>
</tr>
</table>

### 📱 Built for phones too
The customer app is responsive, with a bottom navigation bar and thumb-friendly checkout.

<table>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/mobile-home.jpg" alt="Mobile home" width="250"/></td>
<td align="center" width="33%"><img src="docs/screenshots/mobile-restaurant.jpg" alt="Mobile restaurant" width="250"/></td>
<td align="center" width="33%"><img src="docs/screenshots/mobile-cart.jpg" alt="Mobile cart" width="250"/></td>
</tr>
</table>

### 🏪 The restaurant dashboard
New orders arrive in a live feed. Accept, decline or mark them ready, and keep the menu and opening hours up to date.

<img src="docs/screenshots/owner-orders.jpg" alt="Owner orders" width="92%"/>

<table>
<tr>
<td width="33%"><img src="docs/screenshots/owner-menu.jpg" alt="Owner menu"/></td>
<td width="33%"><img src="docs/screenshots/owner-hours.jpg" alt="Owner working hours"/></td>
<td width="33%"><img src="docs/screenshots/owner-account.jpg" alt="Owner account"/></td>
</tr>
</table>

### 🛵 The driver app
Go online, grab a ready order, and follow the guided delivery steps.

<table>
<tr>
<td width="33%"><img src="docs/screenshots/driver-available.jpg" alt="Available orders"/></td>
<td width="33%"><img src="docs/screenshots/driver-active.jpg" alt="Active delivery"/></td>
<td width="33%"><img src="docs/screenshots/driver-earnings.jpg" alt="Earnings"/></td>
</tr>
</table>

### 🛡️ The admin console
Keep the marketplace healthy: approve partners, watch orders, and run promotions.

<img src="docs/screenshots/admin-dashboard.jpg" alt="Admin dashboard" width="92%"/>

<table>
<tr>
<td width="33%"><img src="docs/screenshots/admin-approvals.jpg" alt="Approvals"/></td>
<td width="33%"><img src="docs/screenshots/admin-orders.jpg" alt="Order monitor"/></td>
<td width="33%"><img src="docs/screenshots/admin-promotions.jpg" alt="Coupons"/></td>
</tr>
</table>

> Screenshots were taken from a local demo database with sample restaurants and orders.

---

## 🧭 How it works

### One order, four roles

```mermaid
sequenceDiagram
    autonumber
    actor C as 🛍️ Customer
    participant API as ⚙️ Loqma API
    actor O as 🏪 Restaurant
    actor D as 🛵 Driver
    actor A as 🛡️ Admin

    A->>API: Approve restaurant and driver
    C->>API: Add items, check out (address, payment, coupon or points)
    API-->>O: New order (PLACED)
    O->>API: Accept, then mark READY
    API-->>D: Order appears in "Available"
    D->>API: Accept, picked up, delivered
    API-->>C: Notifications along the way
    C->>API: Rate restaurant and driver
    API-->>C: Reward points awarded
    A->>API: Monitor orders and revenue
```

### Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ACCEPTED: restaurant accepts
    PLACED --> REJECTED: restaurant declines
    PLACED --> CANCELLED: customer cancels
    ACCEPTED --> CANCELLED: customer cancels
    ACCEPTED --> PREPARING
    PREPARING --> READY
    ACCEPTED --> READY
    READY --> PICKED_UP: driver collects
    PICKED_UP --> DELIVERED
    DELIVERED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

### Architecture

```mermaid
flowchart LR
    subgraph Browser["🌐 Frontend: HTML, CSS, Bootstrap, vanilla JS"]
        CU[Customer app]
        OW[Owner dashboard]
        DR[Driver app]
        AD[Admin console]
    end

    subgraph Server["☕ Backend: Spring Boot 3, Java 21"]
        SEC["Spring Security<br/>JWT auth + roles"]
        MOD["auth · customer · owner<br/>driver · admin · order<br/>coupon · notification"]
    end

    DB[("🗄️ MySQL 8")]
    IMG["☁️ Cloudinary<br/>images"]

    CU & OW & DR & AD -- "REST / JSON" --> SEC --> MOD
    MOD --> DB
    MOD -.-> IMG
```

### Highlights under the hood
- **Role-based security** with stateless JWT sessions (customer, restaurant owner, driver, admin)
- **Approval workflow**: restaurants stay hidden from customers until an admin approves them
- **Operating-hours aware**: a restaurant can only be ordered from when its owner has it open *and* it is inside its schedule
- **Delivery range check** between the restaurant and the customer's pinned location
- **Rewards engine** with earn, redeem and refund-on-cancel rules
- **Layered backend** per module: `controller → service → repository → entity`, with DTOs at the edge
- **Unit tests** (JUnit 5 and Mockito) for core business rules

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | HTML5, CSS3, Bootstrap 5, vanilla JavaScript (no build step), Leaflet maps |
| **Backend** | Java 21, Spring Boot 3.5, Spring Web, Spring Security, Spring Data JPA / Hibernate, Bean Validation |
| **Database** | MySQL 8 |
| **Auth** | JWT (jjwt), BCrypt password hashing |
| **Media** | Cloudinary image hosting |
| **Testing** | JUnit 5, Mockito, Spring Boot Test |
| **Tooling** | Maven, Lombok, Git and GitHub pull requests |

---

## 🚀 Run it locally

### 1. Install these first (one time)

| Tool | Version | Notes |
|---|---|---|
| Git | any recent | https://git-scm.com |
| JDK | **21** | Must be 21. Check with `java -version` |
| Maven | 3.9+ | Check with `mvn -version`. Download from https://maven.apache.org and add its `bin` folder to PATH |
| MySQL | 8.x | Remember the **root password** you set during install |
| VS Code | latest | https://code.visualstudio.com |

**VS Code extensions:** Extension Pack for Java · Spring Boot Extension Pack · Live Server · Lombok Annotations Support

You do **not** need Postman, Node, Sass, Tailwind or any bundler. Java libraries download automatically on the first run, and Bootstrap loads from a link in the HTML.

### 2. Get the project

```bash
git clone https://github.com/OmarFarouk-Code/Loqma_Food-Ordering-Platform.git
cd Loqma_Food-Ordering-Platform
git checkout dev
```

### 3. Start the backend

1. Create the file `backend/src/main/resources/application-local.properties` with your own settings:

   ```properties
   spring.datasource.url=jdbc:mysql://localhost:3306/loqma?createDatabaseIfNotExist=true&serverTimezone=UTC
   spring.datasource.username=root
   spring.datasource.password=YOUR_MYSQL_ROOT_PASSWORD
   spring.jpa.show-sql=false

   # Only needed for image uploads (ask the group chat for the team's values)
   cloudinary.cloud-name=
   cloudinary.api-key=
   cloudinary.api-secret=
   ```

2. Replace `YOUR_MYSQL_ROOT_PASSWORD` with **your own MySQL root password**.
   This file is git-ignored so your password never gets uploaded. **Never commit it.**

3. Make sure MySQL is running, then:

   ```bash
   cd backend
   mvn spring-boot:run
   ```

   The first run takes a few minutes. The `loqma` database is created automatically.

4. Check it works: open http://localhost:8080/api/health. You should see `{"status":"ok","app":"Loqma"}`.

### 4. Start the frontend

1. In VS Code open `frontend/pages/customer/home.html`.
2. Right-click in the editor and choose **Open with Live Server** (it opens at `http://127.0.0.1:5500`).
3. Point the frontend at your local backend by editing the single line in `frontend/assets/js/config.js`:

   ```js
   const API_BASE_URL = 'http://localhost:8080';
   ```
   > ⚠️ The committed value points at the deployed server. Change it for local work and **do not commit** that change.

### 5. Try it with demo data

Registering works out of the box: create a customer account from the Register page.
Restaurants and drivers start as *pending*, so an admin has to approve them first.
Admin accounts are not self-service: create one directly in the database (a `users` row with role `ADMIN` plus a matching row in `admins`).
For ready-made sample restaurants and menus, see the SQL files in [`docs/`](docs) (`seed-test-data.sql`, `sample-data.sql`, `sample-reviews.sql`).

### 6. Run the tests

```bash
cd backend
mvn test
```

---

## 🗂️ Project structure

```
Loqma_Food-Ordering-Platform/
├── backend/                       Java server (Spring Boot, Maven)
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/loqma/
│       │   ├── LoqmaApplication.java      Starts the server
│       │   ├── common/                    Shared code: security, errors, enums
│       │   └── auth, customer, owner, driver, admin, order, coupon, notification
│       │         ├── controller/   Receives HTTP requests
│       │         ├── service/      Business rules
│       │         ├── repository/   Talks to the database
│       │         ├── entity/       Classes that become tables
│       │         └── dto/          Shapes of data sent to / from the API
│       └── resources/                     Settings files
├── frontend/
│   ├── assets/                    Shared styles and scripts (auth, api, config)
│   └── pages/
│       ├── auth/       Login, register, pending approval
│       ├── customer/   Home, restaurants, cart, checkout, orders, promotions, profile
│       ├── owner/      Orders, menu, hours, account
│       ├── driver/     Available, active, earnings
│       └── admin/      Dashboard, approvals, orders, promotions
├── docs/                          Sample data and screenshots
├── CONTRIBUTING.md                Team workflow details
└── README.md                      You are here
```

**Calling the backend from a page:** include `config.js` and `api.js`, then:

```js
api.get('/api/health').then(data => console.log(data));
api.post('/api/something', { name: 'Omar' });
```

---

## 👥 The team

Loqma is built by four teams, each owning one part of the platform.

| Team | Screens | Backend package | Frontend folder |
|---|---|---|---|
| **1. Owner** | Menu, Account, Orders, Order Details, Order History, Hours | `owner` | `pages/owner` |
| **2. Admin** | Dashboard, Approvals, Promotions, Orders Monitor, Profile | `admin` | `pages/admin` |
| **3. Driver + Auth** | Active Delivery, Available Orders, Earnings, Register, Login, Notifications | `driver`, `auth`, `notification` | `pages/driver`, `pages/auth`, `pages/notifications` |
| **4. Customer** | Home, Restaurant List, Restaurant Details, Cart, Checkout, Order Tracking, Order History, Promotions | `customer` | `pages/customer` |

Work only inside your team's folders. Shared files (`common/`, `frontend/assets/`) change rarely: tell the group chat before editing them.

---

## 🤝 Contributing

```
main                 final, always working (updated at milestones only)
 └─ dev              all teams merge here
     ├─ team/owner
     ├─ team/admin
     ├─ team/driver-auth
     └─ team/customer
```

**Daily routine**

```bash
git checkout team/<your-team>      # switch to your team branch
git pull                           # get your teammates' latest work
git checkout -b owner/hours-page   # short branch for your task
# ... write code ...
git add .
git commit -m "Add hours page layout"
git push -u origin owner/hours-page
```

Then open a **Pull Request** from your task branch into your **team branch** and ask a teammate to review it.

**Rules**
- Never push straight to `main` or `dev`.
- Commit small and often, with a clear message.
- Before merging your team branch into `dev`, pull `dev` into it first and fix conflicts there.
- Merge team branches into `dev` at least weekly so work does not drift apart.
- Never commit passwords or `application-local.properties`.

Full details are in [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 🩺 Troubleshooting

| Problem | Fix |
|---|---|
| `mvn` is not recognized | Maven isn't installed or not on PATH. Reopen the terminal after installing |
| `java -version` is not 21 | Install JDK 21 and set it as the default (`JAVA_HOME`) |
| `Access denied for user 'root'` | Wrong password in `application-local.properties` |
| `Communications link failure` | MySQL isn't running. Start the MySQL service |
| `Port 8080 already in use` | Another program uses 8080. Close it, or change `server.port` in `application.properties` |
| Pages load but nothing shows, or network errors | Backend isn't running, or `config.js` points at the wrong address. Open pages through Live Server (`127.0.0.1:5500`) |
| Red errors on `@Getter` / `@Data` in VS Code | Install the Lombok extension and reload VS Code |
| Git says "merge conflict" | Open the file, keep the right code, remove the `<<<<` / `====` / `>>>>` lines, then `git add` and commit. Ask for help if unsure |

Stuck? Copy the **full error message** and send it to the group chat.

---

<div align="center">

**Made with ❤️ and a lot of ☕ by the Loqma team**

*Skip the cooking, we've got your back.*

</div>
