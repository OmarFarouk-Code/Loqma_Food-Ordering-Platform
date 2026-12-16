package com.loqma.common.config;

import com.loqma.auth.entity.User;
import com.loqma.auth.repository.UserRepository;
import com.loqma.auth.service.JwtService;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Date;
import java.util.List;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                Claims claims = jwtService.parseToken(header.substring(7));
                // Review tokens must never log anyone in, even after the account is approved
                User user = JwtService.isLoginToken(claims)
                        ? userRepository.findById(claims.getSubject()).orElse(null)
                        : null;
                if (user != null && isAllowed(user) && !issuedBeforePasswordChange(claims, user)) {
                    var auth = new UsernamePasswordAuthenticationToken(
                            user.getId(), null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            } catch (JwtException | IllegalArgumentException e) {
                // bad or expired token: the request stays "not logged in"
            }
        }
        chain.doFilter(request, response);
    }


    /**
     * A password change logs out every older session. JWT iat only has second precision, so the
     * comparison is in whole seconds: a token issued in the same second as the change still works.
     */
    static boolean issuedBeforePasswordChange(Claims claims, User user) {
        Instant changedAt = user.getPasswordChangedAt();
        if (changedAt == null) return false;
        Date issuedAt = claims.getIssuedAt();
        if (issuedAt == null) return true;
        return issuedAt.toInstant().getEpochSecond() < changedAt.getEpochSecond();
    }

    private boolean isAllowed(User user) {
        if (user.getStatus() == AccountStatus.ACTIVE) return true;
        return user.getStatus() == AccountStatus.DEACTIVATED && user.getRole() == UserRole.DRIVER;
    }
}