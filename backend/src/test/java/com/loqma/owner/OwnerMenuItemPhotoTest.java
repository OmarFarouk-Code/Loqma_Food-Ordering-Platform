package com.loqma.owner;

import com.loqma.owner.controller.OwnerMenuItemController;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.exception.ResourceNotFoundException;
import com.loqma.owner.repository.OwnerMenuItemRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.ImageStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OwnerMenuItemPhotoTest {

    @Mock private OwnerMenuItemRepository menuItemRepository;
    @Mock private ImageStorageService imageStorageService;
    @Mock private CurrentOwnerProvider currentOwner;

    @Test
    void ownerCannotReplaceThePhotoOfAnotherRestaurantsItem() throws Exception {
        OwnerMenuItemController controller =
                new OwnerMenuItemController(menuItemRepository, imageStorageService, currentOwner);
        when(currentOwner.getRestaurant()).thenReturn(Restaurant.builder().id("my-restaurant").build());
        when(menuItemRepository.findByIdAndRestaurantId("their-item", "my-restaurant"))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> controller.uploadPhoto("their-item",
                new MockMultipartFile("file", "x.png", "image/png", new byte[]{1})));

        verify(imageStorageService, never()).upload(any(), any());
        verify(menuItemRepository, never()).save(any());
    }
}
