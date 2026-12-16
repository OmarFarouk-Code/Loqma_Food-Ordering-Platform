package com.loqma.owner.repository;

import com.loqma.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OwnerNotificationRepository extends JpaRepository<Notification, String> {
}