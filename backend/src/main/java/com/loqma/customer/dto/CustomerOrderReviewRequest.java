package com.loqma.customer.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class CustomerOrderReviewRequest {

    @NotNull
    @Min(1)
    @Max(5)
    private Integer restaurantRating;

    @Min(1)
    @Max(5)
    private Integer driverRating;

    @Size(max = 1000)
    private String restaurantComment;

    @Size(max = 1000)
    private String driverComment;
}
