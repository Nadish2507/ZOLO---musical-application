package com.zolo.service;

import com.zolo.dto.auth.AuthResponse;
import com.zolo.dto.auth.LoginRequest;
import com.zolo.dto.auth.RegisterRequest;
import com.zolo.dto.user.UserDto;
import com.zolo.entity.Role;
import com.zolo.entity.User;
import com.zolo.exception.ConflictException;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.exception.UnauthorizedException;
import com.zolo.mapper.UserMapper;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import java.util.Locale;
import java.util.Optional;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    public record AuthSessionResult(AuthResponse response, String refreshToken) {
    }

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final UserMapper userMapper;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            RefreshTokenService refreshTokenService,
            UserMapper userMapper
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.userMapper = userMapper;
    }

    @Transactional
    public AuthSessionResult register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        String normalizedUsername = request.username().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists.");
        }
        if (userRepository.existsByUsernameIgnoreCase(normalizedUsername)) {
            throw new ConflictException("This username is already taken.");
        }

        Role userRole = roleRepository.findByName(Role.ROLE_USER)
                .orElseThrow(() -> new IllegalStateException("Default ROLE_USER is not configured."));

        User user = new User(
                normalizedEmail,
                normalizedUsername,
                passwordEncoder.encode(request.password()),
                request.displayName().trim()
        );
        user.getRoles().add(userRole);
        User saved = userRepository.save(user);

        return issueSession(saved);
    }

    @Transactional
    public AuthSessionResult login(LoginRequest request) {
        String trimmedIdentifier = request.identifier().trim();
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(trimmedIdentifier, request.password())
            );
        } catch (DisabledException ex) {
            throw new UnauthorizedException("Account is disabled.");
        } catch (BadCredentialsException ex) {
            throw new UnauthorizedException("Invalid username/email or password.");
        }

        User user = findByIdentifier(trimmedIdentifier)
                .orElseThrow(() -> new UnauthorizedException("Invalid username/email or password."));
        return issueSession(user);
    }

    private Optional<User> findByIdentifier(String trimmedIdentifier) {
        if (trimmedIdentifier.contains("@")) {
            return userRepository.findByEmailIgnoreCase(trimmedIdentifier)
                    .or(() -> userRepository.findByUsernameIgnoreCase(trimmedIdentifier));
        }
        return userRepository.findByUsernameIgnoreCase(trimmedIdentifier)
                .or(() -> userRepository.findByEmailIgnoreCase(trimmedIdentifier));
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthSessionResult refresh(String rawRefreshToken) {
        RefreshTokenService.RotatedRefreshToken rotated = refreshTokenService.rotate(rawRefreshToken);
        String accessToken = jwtService.generateAccessToken(rotated.user());
        return new AuthSessionResult(
                new AuthResponse(accessToken, userMapper.toDto(rotated.user())),
                rotated.newRawToken()
        );
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenService.revokeByRawToken(rawRefreshToken);
    }

    @Transactional(readOnly = true)
    public UserDto currentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        return userMapper.toDto(user);
    }

    private AuthSessionResult issueSession(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        RefreshTokenService.IssuedRefreshToken refresh = refreshTokenService.issueNewFamily(user);
        return new AuthSessionResult(
                new AuthResponse(accessToken, userMapper.toDto(user)),
                refresh.rawToken()
        );
    }
}
