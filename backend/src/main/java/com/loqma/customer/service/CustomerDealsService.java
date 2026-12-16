package com.loqma.customer.service;

import com.loqma.customer.dto.DealDto;
import com.loqma.customer.dto.PagedResponse;
import com.loqma.customer.repository.CustomerMenuItemRepository;
import com.loqma.owner.entity.MenuItem;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomerDealsService {

    private static final int MAX_PAGE_SIZE = 50;

    private final CustomerMenuItemRepository menuItemRepository;

    @Transactional(readOnly = true)
    public PagedResponse<DealDto> getDeals(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);

        // Ordering (biggest discount first) is part of the query itself
        Page<MenuItem> result = menuItemRepository.findDeals(PageRequest.of(safePage, safeSize));

        return PagedResponse.<DealDto>builder()
                .items(result.getContent().stream().map(this::toDto).toList())
                .page(result.getNumber())
                .size(result.getSize())
                .totalItems(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .hasNext(result.hasNext())
                .build();
    }

    private DealDto toDto(MenuItem item) {
        double original = item.getBasePrice() == null ? 0.0 : item.getBasePrice();
        double percent = item.getDiscountPercent() == null ? 0.0 : item.getDiscountPercent();
        double discounted = Math.round(original * (1 - percent / 100.0) * 100.0) / 100.0;

        return DealDto.builder()
                .menuItemId(item.getId())
                .restaurantId(item.getRestaurant().getId())
                .restaurantName(item.getRestaurant().getName())
                .name(item.getName())
                .photo(item.getPhoto())
                .originalPrice(original)
                .discountedPrice(discounted)
                .discountPercent(percent)
                .build();
    }
}