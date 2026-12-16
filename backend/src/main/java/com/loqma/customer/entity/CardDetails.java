package com.loqma.customer.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "card_details")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CardDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    // Never store the full card number or the CVV (PCI DSS). Only the masked number is kept.
    @Column(name = "card_number_masked", length = 25, nullable = false)
    private String cardNumberMasked;

    @Column(name = "expiry_date", length = 10, nullable = false)
    private String expiryDate;

    @Column(name = "cardholder_name", length = 100, nullable = false)
    private String cardholderName;
}