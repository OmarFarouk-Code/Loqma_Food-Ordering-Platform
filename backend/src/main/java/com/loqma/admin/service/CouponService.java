package com.loqma.admin.service;

import com.loqma.order.entity.Coupon;
import com.loqma.admin.dto.CouponCheckResponse;
import com.loqma.admin.dto.CouponCheckStatus;
import com.loqma.coupon.AdminCouponRepository;
import com.loqma.coupon.CouponRequest;
import com.loqma.coupon.CouponResponse;
import com.loqma.coupon.exception.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Locale;

@Service
public class CouponService {

    private final AdminCouponRepository repo;

    public CouponService(AdminCouponRepository repo) {
        this.repo = repo;
    }


    @Transactional
    public CouponResponse create(CouponRequest req) {
        String code = normalize(req.code());
        if (repo.existsByCodeIgnoreCase(code)) throw new DuplicateCouponCodeException(code);

        Coupon c = new Coupon();
        apply(c, req, code);
        c.setIsActive(true);
        return CouponResponse.from(repo.save(c));
    }

    @Transactional(readOnly = true)
    public Page<CouponResponse> list(Boolean active, Pageable pageable) {
        Page<Coupon> page = (active == null) ? repo.findAll(pageable) : repo.findByIsActive(active, pageable);
        return page.map(CouponResponse::from);
    }

    @Transactional(readOnly = true)
    public CouponResponse get(String id) {
        return CouponResponse.from(find(id));
    }

    @Transactional
    public CouponResponse update(String id, CouponRequest req) {
        Coupon c = repo.findByIdForUpdate(id).orElseThrow(() -> new CouponNotFoundException(id));
        assertNotUsed(c, "edited");

        String code = normalize(req.code());
        if (repo.existsByCodeIgnoreCaseAndIdNot(code, id)) throw new DuplicateCouponCodeException(code);

        apply(c, req, code);
        return CouponResponse.from(c);
    }
    
    @Transactional(readOnly = true)
    public CouponCheckResponse check(String rawCode, BigDecimal subtotal) {
        String code = normalize(rawCode);
        Coupon c = repo.findByCodeIgnoreCase(code).orElse(null);

        // Unknown and deactivated look the same to the customer.
        if (c == null || !Boolean.TRUE.equals(c.getIsActive())) {
            return CouponCheckResponse.rejected(CouponCheckStatus.INVALID_CODE,
                    "This coupon code is not valid.", code);
        }
        if (c.isExpired()) {
            return CouponCheckResponse.rejected(CouponCheckStatus.EXPIRED,
                    "This coupon has expired.", c.getCode());
        }
        if (c.isUsageLimitReached()) {
            return CouponCheckResponse.rejected(CouponCheckStatus.USAGE_LIMIT_REACHED,
                    "This coupon has reached its usage limit.", c.getCode());
        }
        BigDecimal minimum = c.getMinimumOrderAmount() == null
                ? BigDecimal.ZERO : BigDecimal.valueOf(c.getMinimumOrderAmount());
        BigDecimal discountAmount = c.getDiscountAmount() == null
                ? BigDecimal.ZERO : BigDecimal.valueOf(c.getDiscountAmount());
        if (subtotal.compareTo(minimum) < 0) {
            BigDecimal needed = minimum.subtract(subtotal);
            return CouponCheckResponse.minimumNotMet(c, minimum, needed,
                    "Add EGP " + money(needed) + " more to use this coupon (minimum order EGP "
                            + money(minimum) + ").");
        }

        // Fixed amount, but never more than the subtotal.
        return CouponCheckResponse.valid(c, discountAmount.min(subtotal));
    }

    private String money(BigDecimal v) { return v.stripTrailingZeros().toPlainString(); }


    @Transactional
    public CouponResponse setActive(String id, boolean active) {
        Coupon c = repo.findByIdForUpdate(id).orElseThrow(() -> new CouponNotFoundException(id));
        if (Boolean.TRUE.equals(c.getIsActive()) == active) return CouponResponse.from(c);
        // Deactivating is always allowed so a leaked code can be switched off; re-activating a used one is not.
        if (active) assertNotUsed(c, "activated");
        c.setIsActive(active);
        return CouponResponse.from(c);
    }

    // ---- helpers ----

    private Coupon find(String id) {
        return repo.findById(id).orElseThrow(() -> new CouponNotFoundException(id));
    }

    private void assertNotUsed(Coupon c, String action) {
        if (c.isUsed()) throw new CouponLockedException(c.getCode(), action);
    }

    private void apply(Coupon c, CouponRequest r, String code) {
        // A coupon expiring today is still usable today (see Coupon.isExpired).
        if (r.expiryDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expiry date can't be in the past.");
        }
        if (r.maxUses() != null && r.maxUses() < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Max uses must be at least 1.");
        }
        c.setName(r.name().trim());
        c.setCode(code);
        c.setDiscountAmount(r.discountAmount().doubleValue());
        c.setExpiryDate(r.expiryDate());
        c.setMinimumOrderAmount(r.minimumOrderAmount().doubleValue());
        c.setMaxUses(r.maxUses());
    }

    private String normalize(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }
}
