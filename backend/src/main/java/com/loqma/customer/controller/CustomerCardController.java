package com.loqma.customer.controller;

import com.loqma.customer.dto.SavedCardDto;
import com.loqma.customer.service.CustomerCardService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/customer/cards")
@RequiredArgsConstructor
public class CustomerCardController {

    private final CustomerCardService service;

    @GetMapping
    public List<SavedCardDto> list() {
        return service.list();
    }
}