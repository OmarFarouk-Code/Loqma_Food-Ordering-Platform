package com.loqma.owner.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {}

    public enum DeclineReason { OUT_OF_STOCK, TOO_BUSY, OTHER }

    /** note is required only when reason is OTHER. */
    public record DeclineRequest(@NotNull DeclineReason reason, @Size(max = 400) String note) {}

    public record OrderItemView(String name, String size, List<String> extras,
                                int quantity, String note, Double priceAtPlacement) {}

    public record DriverView(
            String name,
            String phone,
            String plateNumber,
            Double averageRating,
            String status) {}

    /** One card on the Orders screen. */
    public record OrderCard(
            String id,
            String orderNumber,
            String status,
            String fulfillment,
            LocalDateTime receivedAt,
            long receivedMinutesAgo,
            List<OrderItemView> items,
            String customerNotes,
            Double total,
            boolean canAccept,
            List<String> outOfStockItems,
            boolean canMarkReady,
            boolean canUndoReady,
            boolean cancelledByCustomer,
            DriverView driver) {}

    public record Timeline(LocalDateTime received, LocalDateTime accepted, LocalDateTime ready,
                           LocalDateTime pickedUp, LocalDateTime delivered) {}

    public record OrderDetails(
            OrderCard order,
            String customerName,
            String contactPhone,
            String deliveryAddress,
            String paymentMethod,
            String paymentStatus,
            Timeline timeline,
            DriverView driver,
            String declineReason) {}

    public record HistoryItem(
            String id,
            String orderNumber,
            LocalDateTime receivedAt,
            List<OrderItemView> items,
            String finalStatus,
            String reason,
            Double total,
            String customerName,
            String deliveryAddress) {}

    public record HistoryPage(List<HistoryItem> items, int page, int size,
                              int totalPages, long totalItems) {}
}