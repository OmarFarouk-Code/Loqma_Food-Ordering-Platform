package com.loqma.admin.config;

import com.loqma.admin.entity.Admin;
import com.loqma.auth.repository.UserRepository;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Creates the admin account on startup from app.admin.* settings, because registration
 * refuses the ADMIN role. Does nothing if the email or password is blank, or if a user
 * with that email or phone already exists.
 */
@Component
public class AdminAccountSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminAccountSeeder.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String phone;

    public AdminAccountSeeder(UserRepository userRepository,
                              PasswordEncoder passwordEncoder,
                              @Value("${app.admin.email:}") String email,
                              @Value("${app.admin.password:}") String password,
                              @Value("${app.admin.phone:}") String phone) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
        this.phone = phone;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() || password.isBlank() || phone.isBlank()) {
            log.info("Admin account not created: app.admin.email, password or phone is not set");
            return;
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String trimmedPhone = phone.trim();
        if (userRepository.findByEmail(normalizedEmail).isPresent()
                || userRepository.existsByPhone(trimmedPhone)) {
            return;
        }

        Admin admin = new Admin();
        admin.setName("Admin");
        admin.setEmail(normalizedEmail);
        admin.setPhone(trimmedPhone);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setRole(UserRole.ADMIN);
        admin.setStatus(AccountStatus.ACTIVE);
        admin.setAdminCode("ADMIN-001");
        userRepository.save(admin);
        log.info("Admin account created for {}", normalizedEmail);
    }
}
