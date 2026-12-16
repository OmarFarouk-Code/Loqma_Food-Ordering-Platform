package com.loqma.customer.controller;

import com.loqma.customer.dto.AddressDistanceDto;
import com.loqma.customer.dto.AddressDto;
import com.loqma.customer.dto.AddressRequest;
import com.loqma.customer.service.CustomerAddressService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/customer/addresses")
@RequiredArgsConstructor
public class CustomerAddressController {

    private final CustomerAddressService service;

    @GetMapping
    public List<AddressDto> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AddressDto create(@RequestBody AddressRequest request) {
        return service.create(request);
    }

    @PutMapping("/{addressId}")
    public AddressDto update(@PathVariable String addressId, @RequestBody AddressRequest request) {
        return service.update(addressId, request);
    }

    @PatchMapping("/{addressId}/default")
    public AddressDto setDefault(@PathVariable String addressId) {
        return service.setDefault(addressId);
    }

    @DeleteMapping("/{addressId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String addressId) {
        service.delete(addressId);
    }

    @GetMapping("/{addressId}/distance")
    public AddressDistanceDto distance(@PathVariable String addressId, @RequestParam String restaurantId) {
        return service.checkDistance(addressId, restaurantId);
    }
}