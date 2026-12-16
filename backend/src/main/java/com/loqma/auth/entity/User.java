package com.loqma.auth.entity;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDateTime;

@Entity
@Table(name = "users", indexes = {
        @Index(name = "idx_users_role", columnList = "role"),
        @Index(name = "idx_users_status", columnList = "status")
})
@Inheritance(strategy = InheritanceType.JOINED)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public abstract class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(length = 36, nullable = false)
    private String id;

    @Column(length = 100, nullable = false)
    private String name;

    @Column(length = 255, nullable = false, unique = true)
    private String email;

    @Column(length = 20, nullable = false, unique = true)
    private String phone;

    @Column(name = "password", length = 255, nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(length = 30, nullable = false)
    private UserRole role;

    @Enumerated(EnumType.STRING)
    @Column(length = 30, nullable = false)
    private AccountStatus status = AccountStatus.PENDING_APPROVAL;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "reapplication_attempts", nullable = false)
    private Integer reapplicationAttempts = 0;

    // Nullable so ddl-auto=update can add the column to existing rows
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    /** Login tokens issued before this moment are rejected by JwtAuthFilter. */
    @Column(name = "password_changed_at")
    private Instant passwordChangedAt;

    @PrePersist
    protected void onUserCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
