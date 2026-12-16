package com.loqma.admin;

import com.loqma.admin.dto.CouponCheckResponse;
import com.loqma.admin.dto.CouponCheckStatus;
import com.loqma.admin.service.CouponService;
import com.loqma.coupon.AdminCouponRepository;
import com.loqma.coupon.CouponRequest;
import com.loqma.coupon.CouponResponse;
import com.loqma.coupon.exception.CouponLockedException;
import com.loqma.order.entity.Coupon;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CouponRulesTest {

    @Mock private AdminCouponRepository repo;

    @InjectMocks private CouponService service;

    private Coupon coupon(int usageCount, Integer maxUses) {
        return Coupon.builder()
                .id("c1").name("Ten off").code("TEN")
                .discountAmount(10.0).minimumOrderAmount(0.0)
                .expiryDate(LocalDate.now().plusDays(10))
                .isActive(true).usageCount(usageCount).maxUses(maxUses)
                .build();
    }

    private CouponRequest request(LocalDate expiry, Integer maxUses) {
        return new CouponRequest("Ten off", "ten", new BigDecimal("10.00"), expiry,
                new BigDecimal("0.00"), maxUses);
    }

    @Test
    void checkRejectsCouponThatReachedMaxUses() {
        when(repo.findByCodeIgnoreCase("TEN")).thenReturn(Optional.of(coupon(5, 5)));

        CouponCheckResponse res = service.check("ten", new BigDecimal("100"));

        assertFalse(res.valid());
        assertEquals(CouponCheckStatus.USAGE_LIMIT_REACHED, res.status());
    }

    @Test
    void checkAcceptsCouponBelowMaxUsesOrUnlimited() {
        when(repo.findByCodeIgnoreCase("TEN")).thenReturn(Optional.of(coupon(4, 5)));
        assertTrue(service.check("TEN", new BigDecimal("100")).valid());

        when(repo.findByCodeIgnoreCase("TEN")).thenReturn(Optional.of(coupon(1000, null)));
        assertTrue(service.check("TEN", new BigDecimal("100")).valid());
    }

    @Test
    void createStoresMaxUses() {
        when(repo.existsByCodeIgnoreCase("TEN")).thenReturn(false);
        when(repo.save(any(Coupon.class))).thenAnswer(inv -> inv.getArgument(0));

        CouponResponse res = service.create(request(LocalDate.now().plusDays(3), 50));

        assertEquals(50, res.maxUses());
        assertEquals("TEN", res.code());
    }

    @Test
    void createRejectsPastExpiryWith400() {
        when(repo.existsByCodeIgnoreCase("TEN")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.create(request(LocalDate.now().minusDays(1), null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(repo, never()).save(any());
    }

    @Test
    void createAllowsExpiryToday() {
        when(repo.existsByCodeIgnoreCase("TEN")).thenReturn(false);
        when(repo.save(any(Coupon.class))).thenAnswer(inv -> inv.getArgument(0));

        CouponResponse res = service.create(request(LocalDate.now(), null));

        assertEquals(LocalDate.now(), res.expiryDate());
    }

    @Test
    void updateRejectsPastExpiryWith400() {
        Coupon unused = coupon(0, null);
        when(repo.findByIdForUpdate("c1")).thenReturn(Optional.of(unused));
        when(repo.existsByCodeIgnoreCaseAndIdNot("TEN", "c1")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.update("c1", request(LocalDate.now().minusDays(2), null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals(LocalDate.now().plusDays(10), unused.getExpiryDate());
    }

    @Test
    void usedCouponCanBeDeactivated() {
        Coupon used = coupon(3, null);
        when(repo.findByIdForUpdate("c1")).thenReturn(Optional.of(used));

        CouponResponse res = service.setActive("c1", false);

        assertFalse(res.active());
        assertFalse(used.getIsActive());
    }

    @Test
    void usedCouponStillCannotBeEditedOrReactivated() {
        Coupon used = coupon(3, null);
        used.setIsActive(false);
        when(repo.findByIdForUpdate("c1")).thenReturn(Optional.of(used));

        assertThrows(CouponLockedException.class, () -> service.setActive("c1", true));
        assertThrows(CouponLockedException.class,
                () -> service.update("c1", request(LocalDate.now().plusDays(1), null)));
    }
}
