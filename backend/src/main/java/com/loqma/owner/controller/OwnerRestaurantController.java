package com.loqma.owner.controller;

import com.loqma.owner.dto.RestaurantDtos.ProfileRequest;
import com.loqma.owner.dto.RestaurantDtos.ProfileResponse;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.ImageStorageService;
import com.loqma.owner.service.OwnerRestaurantService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/owner/restaurant")
@RequiredArgsConstructor
public class OwnerRestaurantController {

    private final OwnerRestaurantService restaurantService;
    private final ImageStorageService imageStorageService;
    private final CurrentOwnerProvider currentOwner;

    @GetMapping
    public ProfileResponse get() {
        return restaurantService.get();
    }

    @PutMapping
    public ProfileResponse update(@Valid @RequestBody ProfileRequest request) {
        return restaurantService.update(request);
    }

    @PostMapping(value = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> uploadLogo(@RequestParam("file") MultipartFile file) throws IOException {
        currentOwner.getOwnerId(); // 401 unless a restaurant owner is logged in
        String url = imageStorageService.upload(file, "restaurants/logos");
        return Map.of("logo", url);
    }

    @PostMapping(value = "/cover-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> uploadCoverImage(@RequestParam("file") MultipartFile file) throws IOException {
        currentOwner.getOwnerId(); // 401 unless a restaurant owner is logged in
        String url = imageStorageService.upload(file, "restaurants/covers");
        return Map.of("coverImage", url);
    }
}