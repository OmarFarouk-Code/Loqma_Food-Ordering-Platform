package com.loqma.owner.controller;

import java.io.IOException;
import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.exception.ResourceNotFoundException;
import com.loqma.owner.repository.OwnerMenuItemRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.ImageStorageService;

@RestController
@RequestMapping("/api/owner/menu-items")
public class OwnerMenuItemController {

    private final OwnerMenuItemRepository menuItemRepository;
    private final ImageStorageService imageStorageService;
    private final CurrentOwnerProvider currentOwner;

    public OwnerMenuItemController(OwnerMenuItemRepository menuItemRepository,
                                   ImageStorageService imageStorageService,
                                   CurrentOwnerProvider currentOwner) {
        this.menuItemRepository = menuItemRepository;
        this.imageStorageService = imageStorageService;
        this.currentOwner = currentOwner;
    }

    // Like the logo and cover endpoints: a request without a file gets 415 instead of a 500
    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> uploadPhoto(@PathVariable String id,
                                           @RequestParam("file") MultipartFile file)
            throws IOException {
        // Only items from the logged-in owner's own restaurant
        String restaurantId = currentOwner.getRestaurant().getId();
        MenuItem item = menuItemRepository.findByIdAndRestaurantId(id, restaurantId)
                .orElseThrow(() -> new ResourceNotFoundException("Menu item not found"));
        String url = imageStorageService.upload(file, "menu-items");
        item.setPhoto(url);
        menuItemRepository.save(item);
        return Map.of("photo", url);
    }
}
