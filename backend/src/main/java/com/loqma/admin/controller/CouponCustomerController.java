package com.loqma.admin.controller;

import com.loqma.admin.dto.CouponCheckRequest;
import com.loqma.admin.dto.CouponCheckResponse;
import com.loqma.admin.service.CouponService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** Customer side: Cart "apply coupon". Guests are blocked (they must log in to order). */
@RestController
@RequestMapping("/api/coupons")
@PreAuthorize("hasRole('CUSTOMER')")
public class CouponCustomerController {

    private final CouponService service;

    public CouponCustomerController(CouponService service) { this.service = service; }

    /** Always 200 for a well-formed request; read "valid" + "status" to decide what to show. */
    @PostMapping("/check")
    public CouponCheckResponse check(@Valid @RequestBody CouponCheckRequest req) {
        return service.check(req.code(), req.subtotal());
    }
}
