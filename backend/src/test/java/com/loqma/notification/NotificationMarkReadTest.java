package com.loqma.notification;

import com.loqma.auth.repository.UserRepository;
import com.loqma.customer.entity.Customer;
import com.loqma.notification.repository.NotificationRepository;
import com.loqma.notification.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationMarkReadTest {

    @Mock private NotificationRepository notificationRepository;
    @Mock private UserRepository userRepository;
    @InjectMocks private NotificationService service;

    @BeforeEach
    void setUp() {
        Customer user = new Customer();
        user.setId("user-1");
        when(userRepository.findById("user-1")).thenReturn(Optional.of(user));
    }

    @Test
    void marksTheUsersOwnNotification() {
        when(notificationRepository.markRead("n1", "user-1")).thenReturn(1);
        assertDoesNotThrow(() -> service.markRead("user-1", "n1"));
    }

    @Test
    void someoneElsesNotificationLooksMissing() {
        when(notificationRepository.markRead("n2", "user-1")).thenReturn(0);
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.markRead("user-1", "n2"));
        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
    }
}
