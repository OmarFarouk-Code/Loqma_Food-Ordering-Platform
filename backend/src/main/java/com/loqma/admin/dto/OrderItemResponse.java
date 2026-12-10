package com.loqma.admin.dto;

import com.loqma.order.entity.OrderItem;

import java.util.Collections;
import java.util.List;

public class OrderItemResponse {

    private String id;
    private String itemName;
    private String selectedSize;
    private List<String> selectedExtras;
    private String customerNote;
    private Integer quantity;
    private Double priceAtPlacement;

    public static OrderItemResponse fromEntity(OrderItem item) {
        OrderItemResponse dto = new OrderItemResponse();
        dto.id = item.getId();
        dto.itemName = item.getItemName();
        dto.selectedSize = item.getSelectedSize();
        dto.selectedExtras = item.getSelectedExtras() != null
                ? List.copyOf(item.getSelectedExtras())
                : Collections.emptyList();
        dto.customerNote = item.getCustomerNote();
        dto.quantity = item.getQuantity();
        dto.priceAtPlacement = item.getPriceAtPlacement();
        return dto;
    }

    public String getId() { return id; }
    public String getItemName() { return itemName; }
    public String getSelectedSize() { return selectedSize; }
    public List<String> getSelectedExtras() { return selectedExtras; }
    public String getCustomerNote() { return customerNote; }
    public Integer getQuantity() { return quantity; }
    public Double getPriceAtPlacement() { return priceAtPlacement; }
}
