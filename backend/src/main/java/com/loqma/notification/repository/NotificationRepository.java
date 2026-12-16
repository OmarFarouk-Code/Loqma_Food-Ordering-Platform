package com.loqma.notification.repository;

import com.loqma.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, String> {

    List<Notification> findByUserIdOrderByTimestampDesc(String userId);

    @Query("select count(n) from Notification n where n.user.id = :userId and n.isRead = false")
    long countUnread(@Param("userId") String userId);

    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.isRead = true where n.user.id = :userId and n.isRead = false")
    int markAllRead(@Param("userId") String userId);

    /** Only touches the notification if it belongs to this user. */
    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.isRead = true where n.id = :id and n.user.id = :userId")
    int markRead(@Param("id") String id, @Param("userId") String userId);

    @Modifying(clearAutomatically = true)
    @Query("delete from Notification n where n.user.id = :userId")
    int deleteAllForUser(@Param("userId") String userId);
}