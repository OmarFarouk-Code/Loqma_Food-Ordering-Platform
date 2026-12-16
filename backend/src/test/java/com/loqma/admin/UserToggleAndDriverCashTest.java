package com.loqma.admin;

import com.loqma.admin.dto.DriverCashSettlementResponse;
import com.loqma.admin.entity.Admin;
import com.loqma.admin.repository.AdminDriverRepository;
import com.loqma.admin.repository.AdminUserRepository;
import com.loqma.admin.service.DriverCashService;
import com.loqma.admin.service.UserManagementService;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.customer.entity.Customer;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.service.DriverOfferReleaser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserToggleAndDriverCashTest {

    @Mock private AdminUserRepository adminUserRepository;
    @Mock private DriverOfferReleaser driverOfferReleaser;
    @Mock private AdminDriverRepository adminDriverRepository;

    @InjectMocks private UserManagementService userManagementService;

    private Driver driver(AccountStatus status) {
        Driver d = new Driver();
        d.setId("d1");
        d.setRole(UserRole.DRIVER);
        d.setStatus(status);
        d.setIsOnline(true);
        return d;
    }

    @Test
    void togglingAnAdminIsRefused() {
        Admin admin = new Admin();
        admin.setId("a1");
        admin.setRole(UserRole.ADMIN);
        admin.setStatus(AccountStatus.ACTIVE);
        when(adminUserRepository.findById("a1")).thenReturn(Optional.of(admin));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> userManagementService.toggleUserActiveState("a1"));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        assertEquals(AccountStatus.ACTIVE, admin.getStatus());
        verify(adminUserRepository, never()).save(any());
    }

    @Test
    void deactivatingADriverReleasesTheirPendingOffers() {
        Driver d = driver(AccountStatus.ACTIVE);
        when(adminUserRepository.findById("d1")).thenReturn(Optional.of(d));
        when(adminUserRepository.save(d)).thenReturn(d);

        userManagementService.toggleUserActiveState("d1");

        assertEquals(AccountStatus.DEACTIVATED, d.getStatus());
        assertFalse(d.getIsOnline());
        verify(driverOfferReleaser).releasePendingOffers("d1");
    }

    @Test
    void reactivatingADriverDoesNotTouchOffers() {
        Driver d = driver(AccountStatus.DEACTIVATED);
        when(adminUserRepository.findById("d1")).thenReturn(Optional.of(d));
        when(adminUserRepository.save(d)).thenReturn(d);

        userManagementService.toggleUserActiveState("d1");

        assertEquals(AccountStatus.ACTIVE, d.getStatus());
        verify(driverOfferReleaser, never()).releasePendingOffers(anyString());
    }

    @Test
    void deactivatingACustomerDoesNotTouchOffers() {
        Customer c = new Customer();
        c.setId("c1");
        c.setRole(UserRole.CUSTOMER);
        c.setStatus(AccountStatus.ACTIVE);
        when(adminUserRepository.findById("c1")).thenReturn(Optional.of(c));
        when(adminUserRepository.save(c)).thenReturn(c);

        userManagementService.toggleUserActiveState("c1");

        assertEquals(AccountStatus.DEACTIVATED, c.getStatus());
        verify(driverOfferReleaser, never()).releasePendingOffers(anyString());
    }

    @Test
    void settleCashZeroesTheBalanceAndReturnsTheAmount() {
        Driver d = driver(AccountStatus.ACTIVE);
        d.setCodCashBalance(345.5);
        when(adminDriverRepository.findByIdForUpdate("d1")).thenReturn(Optional.of(d));

        DriverCashSettlementResponse res = new DriverCashService(adminDriverRepository).settleCash("d1");

        assertEquals("d1", res.driverId());
        assertEquals(345.5, res.settledAmount());
        assertEquals(0.0, d.getCodCashBalance());
        verify(adminDriverRepository).save(d);
    }

    @Test
    void settleCashForUnknownDriverIs404() {
        when(adminDriverRepository.findByIdForUpdate("nope")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> new DriverCashService(adminDriverRepository).settleCash("nope"));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }
}
