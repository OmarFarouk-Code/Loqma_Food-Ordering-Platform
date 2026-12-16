package com.loqma.customer.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CustomerOrderItemDto {
    private String id;
    private String itemName;
    private String selectedSize;
    private List<String> selectedExtras;
    private String customerNote;
    private Integer quantity;
    private Double priceAtPlacement;
}
