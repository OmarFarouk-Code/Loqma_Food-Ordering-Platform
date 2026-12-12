package com.loqma.admin;

import com.loqma.admin.config.AdminAccountSeeder;
import com.loqma.admin.entity.Admin;
import com.loqma.auth.entity.User;
import com.loqma.auth.repository.UserRepository;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminAccountSeederTest {

    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;

    @Test
    void createsAnActiveAdminFromSettings() throws Exception {
        when(userRepository.findByEmail("admin@loqma.com")).thenReturn(Optional.empty());
        when(userRepository.existsByPhone("01099999999")).thenReturn(false);
        when(passwordEncoder.encode("S3cret#Password")).thenReturn("hashed");

        new AdminAccountSeeder(userRepository, passwordEncoder,
                " Admin@Loqma.com ", "S3cret#Password", "01099999999").run(null);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        Admin admin = assertInstanceOf(Admin.class, saved.getValue());
        assertEquals("admin@loqma.com", admin.getEmail());
        assertEquals("hashed", admin.getPassword());
        assertEquals(UserRole.ADMIN, admin.getRole());
        assertEquals(AccountStatus.ACTIVE, admin.getStatus());
    }

    @Test
    void doesNothingWhenThePasswordIsNotSet() throws Exception {
        new AdminAccountSeeder(userRepository, passwordEncoder,
                "admin@loqma.com", "", "01099999999").run(null);
        verifyNoInteractions(userRepository, passwordEncoder);
    }

    @Test
    void doesNotCreateASecondAdmin() throws Exception {
        when(userRepository.findByEmail("admin@loqma.com")).thenReturn(Optional.of(new Admin()));

        new AdminAccountSeeder(userRepository, passwordEncoder,
                "admin@loqma.com", "S3cret#Password", "01099999999").run(null);

        verify(userRepository, never()).save(any());
    }
}
