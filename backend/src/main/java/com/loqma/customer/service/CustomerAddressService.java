package com.loqma.customer.service;

import com.loqma.common.enums.AddressLabel;
import com.loqma.customer.dto.AddressDistanceDto;
import com.loqma.customer.dto.AddressDto;
import com.loqma.customer.dto.AddressRequest;
import com.loqma.customer.entity.Address;
import com.loqma.customer.repository.CustomerAddressRepository;
import com.loqma.customer.repository.CustomerFavoriteRepository;
import com.loqma.customer.repository.CustomerRestaurantRepository;
import com.loqma.owner.entity.Restaurant;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomerAddressService {

    private final CustomerAddressRepository addressRepository;
    private final CustomerFavoriteRepository customerRepository; // any Customer repository works for getReferenceById
    private final CustomerRestaurantRepository restaurantRepository;
    private final CurrentCustomerProvider currentCustomer;
    private final DeliveryTimeCalculator calculator;

    @Transactional(readOnly = true)
    public List<AddressDto> list() {
        return addressRepository.findByCustomer(currentCustomer.getCurrentCustomerId())
                .stream().map(this::toDto).toList();
    }

    @Transactional
    public AddressDto create(AddressRequest req) {
        String customerId = currentCustomer.getCurrentCustomerId();

        if (req.getGpsLocation() == null || !calculator.isValidGps(req.getGpsLocation())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "gpsLocation is required as \"lat,lng\", e.g. \"30.0444,31.2357\"");
        }

        boolean first = addressRepository.countByCustomer(customerId) == 0;
        boolean makeDefault = first || Boolean.TRUE.equals(req.getIsDefault());
        if (makeDefault) {
            addressRepository.clearDefault(customerId);
        }

        Address address = Address.builder()
                .customer(customerRepository.getReferenceById(customerId))
                .label(parseLabel(req.getLabel()))
                .gpsLocation(req.getGpsLocation().replace(" ", ""))
                .isDefault(makeDefault)
                .build();
        copyEditableFields(req, address);

        return toDto(addressRepository.save(address));
    }

    @Transactional
    public AddressDto update(String addressId, AddressRequest req) {
        String customerId = currentCustomer.getCurrentCustomerId();
        Address address = findOwned(addressId, customerId);

        if (req.getLabel() != null) {
            address.setLabel(parseLabel(req.getLabel()));
        }
        copyEditableFields(req, address);
        if (req.getGpsLocation() != null && !req.getGpsLocation().isBlank()) {
            if (!calculator.isValidGps(req.getGpsLocation())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "gpsLocation must be \"lat,lng\", e.g. \"30.0444,31.2357\"");
            }
            address.setGpsLocation(req.getGpsLocation().replace(" ", ""));
        }

        if (Boolean.TRUE.equals(req.getIsDefault()) && !address.getIsDefault()) {
            addressRepository.clearDefault(customerId);
            address.setIsDefault(true);
        }
        return toDto(addressRepository.save(address));
    }

    @Transactional
    public AddressDto setDefault(String addressId) {
        String customerId = currentCustomer.getCurrentCustomerId();
        Address address = findOwned(addressId, customerId);
        addressRepository.clearDefault(customerId);
        address.setIsDefault(true);
        return toDto(addressRepository.save(address));
    }

    @Transactional
    public void delete(String addressId) {
        String customerId = currentCustomer.getCurrentCustomerId();
        Address address = findOwned(addressId, customerId);

        if (addressRepository.usedByOrders(addressId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This address is used by past orders and can't be deleted");
        }

        boolean wasDefault = address.getIsDefault();
        addressRepository.delete(address);
        addressRepository.flush();

        if (wasDefault) {
            addressRepository.findByCustomer(customerId).stream().findFirst().ifPresent(next -> {
                next.setIsDefault(true);
                addressRepository.save(next);
            });
        }
    }

    @Transactional(readOnly = true)
    public AddressDistanceDto checkDistance(String addressId, String restaurantId) {
        Address address = findOwned(addressId, currentCustomer.getCurrentCustomerId());
        Restaurant restaurant = restaurantRepository.findById(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        Double km = calculator.roadDistanceKm(restaurant.getGpsLocation(), address.getGpsLocation());
        if (km == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Restaurant or address location is missing, distance can't be checked");
        }

        return AddressDistanceDto.builder()
                .addressId(addressId)
                .restaurantId(restaurantId)
                .distanceKm(Math.round(km * 10) / 10.0)
                .maxDeliveryDistance(restaurant.getMaxDeliveryDistance())
                .withinRange(km <= restaurant.getMaxDeliveryDistance())
                .deliveryTimeMinutes(calculator.estimateMinutes(
                        restaurant.getGpsLocation(), restaurant.getPrepTime(), address.getGpsLocation()))
                .build();
    }

    private Address findOwned(String addressId, String customerId) {
        return addressRepository.findOwned(addressId, customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Address not found"));
    }

    private AddressLabel parseLabel(String label) {
        if (label == null || label.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "label is required, one of " + Arrays.toString(AddressLabel.values()));
        }
        try {
            return AddressLabel.valueOf(label.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "label must be one of " + Arrays.toString(AddressLabel.values()));
        }
    }

    // Only fields that were sent are changed, so a partial edit doesn't wipe the others
    private void copyEditableFields(AddressRequest req, Address a) {
        if (req.getArea() != null) a.setArea(req.getArea().trim());
        if (req.getStreet() != null) a.setStreet(req.getStreet().trim());
        if (req.getBuilding() != null) a.setBuilding(req.getBuilding().trim());
        if (req.getFloor() != null) a.setFloor(req.getFloor().trim());
        if (req.getApartment() != null) a.setApartment(req.getApartment().trim());
        if (req.getLandmark() != null) a.setLandmark(req.getLandmark().trim());
        if (req.getPhone() != null) a.setPhone(req.getPhone().trim());
        if (req.getDeliveryInstructions() != null) a.setDeliveryInstructions(req.getDeliveryInstructions().trim());
    }

    private AddressDto toDto(Address a) {
        return AddressDto.builder()
                .id(a.getId())
                .label(a.getLabel().name())
                .area(a.getArea())
                .street(a.getStreet())
                .building(a.getBuilding())
                .floor(a.getFloor())
                .apartment(a.getApartment())
                .landmark(a.getLandmark())
                .phone(a.getPhone())
                .deliveryInstructions(a.getDeliveryInstructions())
                .gpsLocation(a.getGpsLocation())
                .isDefault(a.getIsDefault())
                .build();
    }
}