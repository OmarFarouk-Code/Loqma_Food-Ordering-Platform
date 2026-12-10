package com.loqma.customer.service;

import com.loqma.customer.dto.SavedCardDto;
import com.loqma.customer.repository.CustomerOrderRepository;
import com.loqma.order.entity.Order;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomerCardService {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("d MMM yyyy");

    private final CustomerOrderRepository orderRepository;
    private final CurrentCustomerProvider currentCustomer;

    public List<SavedCardDto> list() {
        String customerId = currentCustomer.getCurrentCustomerId();
        List<Order> orders = orderRepository.findCardOrders(customerId);

        Map<String, Long> counts = new HashMap<>();
        for (Order order : orders) {
            String masked = order.getPayment().getCardNumberMasked();
            if (masked == null || masked.isBlank()) {
                continue;
            }
            counts.merge(masked, 1L, Long::sum);
        }

        Map<String, SavedCardDto> cards = new LinkedHashMap<>();
        for (Order order : orders) {
            String masked = order.getPayment().getCardNumberMasked();
            if (masked == null || masked.isBlank() || cards.containsKey(masked)) {
                continue;
            }

            String last4 = masked.length() >= 4 ? masked.substring(masked.length() - 4) : masked;
            LocalDateTime used = order.getOrderDate();
            cards.put(masked, new SavedCardDto(masked, last4, used == null ? "" : used.format(DATE_FORMAT), counts.get(masked)));
        }

        return new ArrayList<>(cards.values());
    }
}