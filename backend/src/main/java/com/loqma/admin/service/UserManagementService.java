package com.loqma.admin.service;

import com.loqma.admin.dto.UserResponse;
import com.loqma.admin.repository.AdminUserRepository;
import com.loqma.auth.entity.User;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.service.DriverOfferReleaser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class UserManagementService {

    private final AdminUserRepository adminUserRepository;
    private final DriverOfferReleaser driverOfferReleaser;

    public UserManagementService(AdminUserRepository adminUserRepository,
                                 DriverOfferReleaser driverOfferReleaser) {
        this.adminUserRepository = adminUserRepository;
        this.driverOfferReleaser = driverOfferReleaser;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getUsers(UserRole role, AccountStatus status) {
        List<User> users;
        if (role != null && status != null) {
            users = adminUserRepository.findByRoleAndStatus(role, status);
        } else if (role != null) {
            users = adminUserRepository.findByRole(role);
        } else if (status != null) {
            users = adminUserRepository.findByStatus(status);
        } else {
            users = adminUserRepository.findAll();
        }
        return users.stream().map(UserResponse::fromEntity).toList();
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(String userId) {
        User user = adminUserRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return UserResponse.fromEntity(user);
    }

    @Transactional
    public UserResponse toggleUserActiveState(String userId) {
        User user = adminUserRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        // Protects every admin account, including the caller's own, from being locked out here.
        if (user.getRole() == UserRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin accounts can't be activated or deactivated");
        }

        if (user.getStatus() == AccountStatus.ACTIVE) {
            user.setStatus(AccountStatus.DEACTIVATED);
        } else if (user.getStatus() == AccountStatus.DEACTIVATED) {
            user.setStatus(AccountStatus.ACTIVE);
        } else {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only ACTIVE or DEACTIVATED users can be toggled. Current status: " + user.getStatus()
            );
        }

        boolean deactivatedDriver = user.getRole() == UserRole.DRIVER
                && user.getStatus() == AccountStatus.DEACTIVATED;
        if (deactivatedDriver && user instanceof Driver driver) {
            // Stop dispatch from picking a deactivated driver
            driver.setIsOnline(false);
        }

        User saved = adminUserRepository.save(user);
        if (deactivatedDriver) {
            driverOfferReleaser.releasePendingOffers(saved.getId());
        }
        return UserResponse.fromEntity(saved);
    }
}
