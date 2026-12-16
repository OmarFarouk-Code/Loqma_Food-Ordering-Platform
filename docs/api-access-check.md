# API access check

Run on 2026-12-12 21:20 against a local backend. Every endpoint was called once as a guest (no token) and once with each demo account.
Ids in the paths are made up and request bodies are invalid on purpose, so nothing real was created or changed.

**How to read a cell:** `yes (code)` means the request got past the access checks. A 400, 404 or 409 there is expected, because the ids and bodies are fake.
`no (401)` means a login is required. `no (403)` means this role is not allowed.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@loqma.com | Choose#AStrongOne123 |
| Customer | demo.customer@loqma.test | Demo#Customer2026 |
| Restaurant owner (Demo Kitchen) | demo.owner@loqma.test | Demo#Owner2026! |
| Driver | demo.driver@loqma.test | Demo#Driver2026! |

## Summary

- Endpoints checked: 98 (x 5 callers = 490 requests)
- Access mismatches: 0
- Server errors (5xx): 0

## Results

| Method | Path | Team | Who should have access | Guest | Customer | Owner | Driver | Admin | Result |
|---|---|---|---|---|---|---|---|---|---|
| GET | `/api/health` | Shared | everyone | yes (200) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| POST | `/api/auth/register` | Driver+Auth | everyone | yes (400) | yes (400) | yes (400) | yes (400) | yes (400) | OK |
| POST | `/api/auth/login` | Driver+Auth | everyone | yes (200) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| GET | `/api/auth/me` | Driver+Auth | any logged-in user | no (401) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| PUT | `/api/auth/me` | Driver+Auth | any logged-in user | no (401) | yes (400) | yes (400) | yes (400) | yes (400) | OK |
| PUT | `/api/auth/password` | Driver+Auth | any logged-in user | no (401) | yes (400) | yes (400) | yes (400) | yes (400) | OK |
| GET | `/api/auth/review/status` | Driver+Auth | review token only | no (401) | no (401) | no (401) | no (401) | no (401) | OK |
| POST | `/api/auth/review/retry` | Driver+Auth | review token only | no (401) | no (401) | no (401) | no (401) | no (401) | OK |
| GET | `/api/notifications` | Driver+Auth | any logged-in user | no (401) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| GET | `/api/notifications/unread-count` | Driver+Auth | any logged-in user | no (401) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| PATCH | `/api/notifications/access-check-no-such-id/read` | Driver+Auth | any logged-in user | no (401) | yes (404) | yes (404) | yes (404) | yes (404) | OK |
| PATCH | `/api/notifications/read-all` | Driver+Auth | any logged-in user | no (401) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| DELETE | `/api/notifications` | Driver+Auth | any logged-in user | no (401) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| GET | `/api/driver/availability` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (200) | no (403) | OK |
| PUT | `/api/driver/availability` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (200) | no (403) | OK |
| GET | `/api/driver/earnings` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (200) | no (403) | OK |
| GET | `/api/driver/orders/history` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (200) | no (403) | OK |
| GET | `/api/driver/ratings` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (200) | no (403) | OK |
| GET | `/api/driver/orders/available` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (200) | no (403) | OK |
| GET | `/api/driver/orders/active` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (404) | no (403) | OK |
| POST | `/api/driver/orders/access-check-no-such-id/accept` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (409) | no (403) | OK |
| POST | `/api/driver/orders/access-check-no-such-id/picked-up` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (404) | no (403) | OK |
| POST | `/api/driver/orders/access-check-no-such-id/delivered` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (404) | no (403) | OK |
| PATCH | `/api/driver/offers/access-check-no-such-id/decline` | Driver+Auth | Driver | no (401) | no (403) | no (403) | yes (404) | no (403) | OK |
| GET | `/api/owner/restaurant` | Owner | Owner | no (401) | no (403) | yes (200) | no (403) | no (403) | OK |
| PUT | `/api/owner/restaurant` | Owner | Owner | no (401) | no (403) | yes (400) | no (403) | no (403) | OK |
| POST | `/api/owner/restaurant/logo` | Owner | Owner | no (401) | no (403) | yes (415) | no (403) | no (403) | OK |
| POST | `/api/owner/restaurant/cover-image` | Owner | Owner | no (401) | no (403) | yes (415) | no (403) | no (403) | OK |
| GET | `/api/owner/menu` | Owner | Owner | no (401) | no (403) | yes (200) | no (403) | no (403) | OK |
| POST | `/api/owner/menu` | Owner | Owner | no (401) | no (403) | yes (400) | no (403) | no (403) | OK |
| PUT | `/api/owner/menu/access-check-no-such-id` | Owner | Owner | no (401) | no (403) | yes (400) | no (403) | no (403) | OK |
| DELETE | `/api/owner/menu/access-check-no-such-id` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| PATCH | `/api/owner/menu/access-check-no-such-id/stock` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| POST | `/api/owner/menu-items/access-check-no-such-id/photo` | Owner | Owner | no (401) | no (403) | yes (415) | no (403) | no (403) | OK |
| GET | `/api/owner/operating-hours` | Owner | Owner | no (401) | no (403) | yes (200) | no (403) | no (403) | OK |
| PUT | `/api/owner/operating-hours` | Owner | Owner | no (401) | no (403) | yes (400) | no (403) | no (403) | OK |
| PATCH | `/api/owner/operating-hours/status` | Owner | Owner | no (401) | no (403) | yes (400) | no (403) | no (403) | OK |
| GET | `/api/owner/orders` | Owner | Owner | no (401) | no (403) | yes (200) | no (403) | no (403) | OK |
| GET | `/api/owner/orders/history` | Owner | Owner | no (401) | no (403) | yes (200) | no (403) | no (403) | OK |
| GET | `/api/owner/orders/access-check-no-such-id` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| POST | `/api/owner/orders/access-check-no-such-id/accept` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| POST | `/api/owner/orders/access-check-no-such-id/decline` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| POST | `/api/owner/orders/access-check-no-such-id/ready` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| POST | `/api/owner/orders/access-check-no-such-id/undo-ready` | Owner | Owner | no (401) | no (403) | yes (404) | no (403) | no (403) | OK |
| GET | `/api/admin/dashboard` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (200) | OK |
| GET | `/api/admin/approvals` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (200) | OK |
| GET | `/api/admin/approvals/access-check-no-such-id` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PATCH | `/api/admin/approvals/access-check-no-such-id/approve` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PATCH | `/api/admin/approvals/access-check-no-such-id/reject` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| GET | `/api/admin/users` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (200) | OK |
| GET | `/api/admin/users/pending` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (200) | OK |
| GET | `/api/admin/users/access-check-no-such-id` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PATCH | `/api/admin/users/access-check-no-such-id/approve` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PATCH | `/api/admin/users/access-check-no-such-id/reject` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PATCH | `/api/admin/users/access-check-no-such-id/toggle-active` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| POST | `/api/admin/drivers/access-check-no-such-id/settle-cash` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| GET | `/api/admin/orders` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (200) | OK |
| GET | `/api/admin/orders/access-check-no-such-id` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| POST | `/api/admin/orders/access-check-no-such-id/cancel` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| GET | `/api/admin/coupons` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (200) | OK |
| POST | `/api/admin/coupons` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (400) | OK |
| GET | `/api/admin/coupons/access-check-no-such-id` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PUT | `/api/admin/coupons/access-check-no-such-id` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (400) | OK |
| PATCH | `/api/admin/coupons/access-check-no-such-id/activate` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| PATCH | `/api/admin/coupons/access-check-no-such-id/deactivate` | Admin | Admin | no (401) | no (403) | no (403) | no (403) | yes (404) | OK |
| POST | `/api/coupons/check` | Admin | Customer | no (401) | yes (400) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/restaurants` | Customer | everyone | yes (200) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| GET | `/api/customer/restaurants/access-check-no-such-id` | Customer | everyone | yes (404) | yes (404) | yes (404) | yes (404) | yes (404) | OK |
| GET | `/api/customer/restaurants/access-check-no-such-id/reviews` | Customer | everyone | yes (404) | yes (404) | yes (404) | yes (404) | yes (404) | OK |
| POST | `/api/customer/restaurants/access-check-no-such-id/favorite` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/favorites` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/deals` | Customer | everyone | yes (200) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| GET | `/api/customer/coupons` | Customer | everyone | yes (200) | yes (200) | yes (200) | yes (200) | yes (200) | OK |
| GET | `/api/restaurants/access-check-no-such-id/menu` | Customer | everyone | yes (404) | yes (404) | yes (404) | yes (404) | yes (404) | OK |
| GET | `/api/customer/addresses` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| POST | `/api/customer/addresses` | Customer | Customer | no (401) | yes (400) | no (403) | no (403) | no (403) | OK |
| PUT | `/api/customer/addresses/access-check-no-such-id` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| PATCH | `/api/customer/addresses/access-check-no-such-id/default` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| DELETE | `/api/customer/addresses/access-check-no-such-id` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/addresses/access-check-no-such-id/distance` | Customer | Customer | no (401) | yes (400) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/cards` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| POST | `/api/customer/checkout/preview` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| POST | `/api/customer/checkout` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/orders` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/orders/access-check-no-such-id` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| POST | `/api/customer/orders/access-check-no-such-id/cancel` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| POST | `/api/customer/orders/access-check-no-such-id/review` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/rewards` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| GET | `/api/customer/rewards/transactions` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| GET | `/api/carts/access-check-no-such-id` | Customer | Customer | no (401) | yes (200) | no (403) | no (403) | no (403) | OK |
| GET | `/api/carts/access-check-no-such-id/receipt` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/carts/user/access-check-no-such-id/receipt` | Customer | Customer | no (401) | yes (403) | no (403) | no (403) | no (403) | OK |
| POST | `/api/carts/access-check-no-such-id` | Customer | Customer | no (401) | yes (400) | no (403) | no (403) | no (403) | OK |
| PATCH | `/api/carts/access-check-no-such-id` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| DELETE | `/api/carts/access-check-no-such-id` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| DELETE | `/api/carts/access-check-no-such-id/items` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/carts/items/restaurant?itemId=access-check-no-such-id` | Customer | Customer | no (401) | yes (404) | no (403) | no (403) | no (403) | OK |
| GET | `/api/carts/items/compare/restaurant?item1Id=access-check-no-such-id&item2Id=access-check-no-such-id` | Customer | everyone | yes (404) | yes (404) | yes (404) | yes (404) | yes (404) | OK |

Ownership (one user reaching another user's cart, order, address or menu item) is checked inside the services and covered by the unit tests and the end-to-end flow test.
