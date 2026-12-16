package com.loqma.common;

import com.loqma.admin.controller.CouponCustomerController;
import com.loqma.admin.service.CouponService;
import com.loqma.auth.controller.AuthController;
import com.loqma.auth.repository.UserRepository;
import com.loqma.auth.service.AuthService;
import com.loqma.auth.service.JwtService;
import com.loqma.auth.service.ReviewService;
import com.loqma.common.config.JwtAuthFilter;
import com.loqma.common.config.SecurityConfig;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.customer.controller.CartController;
import com.loqma.customer.controller.MenuController;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.service.CartService;
import com.loqma.customer.service.MenuService;
import com.loqma.driver.entity.Driver;
import com.loqma.owner.controller.OwnerMenuItemController;
import com.loqma.owner.repository.OwnerMenuItemRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.ImageStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Boots the real SecurityConfig + JwtAuthFilter and checks who can reach what. */
@WebMvcTest(controllers = {
        OwnerMenuItemController.class, CartController.class, MenuController.class,
        AuthController.class, CouponCustomerController.class})
@Import({SecurityConfig.class, JwtAuthFilter.class, JwtService.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-that-is-long-enough-for-hs256-signing",
        "app.jwt.expiration-ms=60000",
        "loqma.cors.allowed-origins=http://localhost:5500"})
class SecurityRulesTest {

    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private UserRepository userRepository;
    @MockitoBean private OwnerMenuItemRepository ownerMenuItemRepository;
    @MockitoBean private ImageStorageService imageStorageService;
    @MockitoBean private CurrentOwnerProvider currentOwnerProvider;
    @MockitoBean private CartService cartService;
    @MockitoBean private MenuService menuService;
    @MockitoBean private AuthService authService;
    @MockitoBean private ReviewService reviewService;
    @MockitoBean private CouponService couponService;

    private Customer customer;
    private Driver driver;

    @BeforeEach
    void setUp() {
        customer = new Customer();
        customer.setId("customer-1");
        customer.setRole(UserRole.CUSTOMER);
        customer.setStatus(AccountStatus.ACTIVE);
        when(userRepository.findById("customer-1")).thenReturn(Optional.of(customer));

        driver = new Driver();
        driver.setId("driver-1");
        driver.setRole(UserRole.DRIVER);
        driver.setStatus(AccountStatus.ACTIVE);
        when(userRepository.findById("driver-1")).thenReturn(Optional.of(driver));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private MockMultipartFile photo() {
        return new MockMultipartFile("file", "x.png", "image/png", new byte[]{1});
    }

    @Test
    void anonymousCannotUploadOwnerPhotos() throws Exception {
        mvc.perform(multipart("/api/owner/menu-items/item-1/photo").file(photo()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void customerCannotUseOwnerEndpoints() throws Exception {
        mvc.perform(multipart("/api/owner/menu-items/item-1/photo").file(photo())
                        .header("Authorization", bearer(jwtService.generateToken(customer))))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousCannotOpenACart() throws Exception {
        mvc.perform(get("/api/carts/user/customer-1/receipt")).andExpect(status().isUnauthorized());
    }

    @Test
    void customerCanOpenTheirCart() throws Exception {
        mvc.perform(get("/api/carts/user/customer-1/receipt")
                        .header("Authorization", bearer(jwtService.generateToken(customer))))
                .andExpect(status().isOk());
    }

    @Test
    void reviewTokenDoesNotLogAnyoneIn() throws Exception {
        mvc.perform(get("/api/carts/user/customer-1/receipt")
                        .header("Authorization", bearer(jwtService.generateReviewToken(customer))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void guestsCanStillBrowseMenus() throws Exception {
        mvc.perform(get("/api/restaurants/r1/menu")).andExpect(status().isOk());
    }

    @Test
    void passwordChangeWithoutLoginIs401Not500() throws Exception {
        mvc.perform(put("/api/auth/password").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void couponCheckIsForCustomersOnly() throws Exception {
        String body = "{\"code\":\"SAVE10\",\"cartSubtotal\":100}";
        mvc.perform(post("/api/coupons/check").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/coupons/check").contentType(MediaType.APPLICATION_JSON).content(body)
                        .header("Authorization", bearer(jwtService.generateToken(driver))))
                .andExpect(status().isForbidden());
    }
}
