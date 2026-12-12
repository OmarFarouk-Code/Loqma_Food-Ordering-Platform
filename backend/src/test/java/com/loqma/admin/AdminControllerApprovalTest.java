package com.loqma.admin;

import com.loqma.admin.controller.AdminController;
import com.loqma.admin.repository.AdminUserRepository;
import com.loqma.admin.service.ApprovalService;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.driver.entity.Driver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** The legacy /api/admin/users/{id}/approve|reject endpoints must follow ApprovalService's rules. */
@ExtendWith(MockitoExtension.class)
class AdminControllerApprovalTest {

    @Mock private AdminUserRepository adminUserRepository;

    private AdminController controller;

    @BeforeEach
    void setUp() {
        controller = new AdminController(adminUserRepository, new ApprovalService(adminUserRepository));
    }

    private Driver user(AccountStatus status) {
        Driver d = new Driver();
        d.setId("u1");
        d.setRole(UserRole.DRIVER);
        d.setStatus(status);
        when(adminUserRepository.findById("u1")).thenReturn(Optional.of(d));
        return d;
    }

    @Test
    void rejectWithoutBodyOrReasonIs400() {
        for (AdminController.RejectRequest req : new AdminController.RejectRequest[]{
                null, new AdminController.RejectRequest(null), new AdminController.RejectRequest("   ")}) {
            ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                    () -> controller.reject("u1", req));
            assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        }
        verify(adminUserRepository, never()).save(any());
    }

    @Test
    void rejectOfNonPendingUserIsRefusedByApprovalService() {
        Driver active = user(AccountStatus.ACTIVE);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> controller.reject("u1", new AdminController.RejectRequest("bad documents")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals(AccountStatus.ACTIVE, active.getStatus());
        verify(adminUserRepository, never()).save(any());
    }

    @Test
    void approveOfNonPendingUserIsRefused() {
        Driver rejected = user(AccountStatus.REJECTED);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> controller.approve("u1"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals(AccountStatus.REJECTED, rejected.getStatus());
    }

    @Test
    void rejectOfPendingUserStoresTrimmedReason() {
        Driver pending = user(AccountStatus.PENDING_APPROVAL);
        when(adminUserRepository.save(pending)).thenReturn(pending);

        controller.reject("u1", new AdminController.RejectRequest("  blurry licence  "));

        assertEquals(AccountStatus.REJECTED, pending.getStatus());
        assertEquals("blurry licence", pending.getRejectionReason());
    }

    @Test
    void approvalServiceRejectsNullReasonInsteadOfThrowingNpe() {
        ApprovalService service = new ApprovalService(adminUserRepository);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.rejectUser("u1", null));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }
}
