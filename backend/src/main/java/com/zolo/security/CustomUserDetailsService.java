package com.zolo.security;

import com.zolo.entity.User;
import com.zolo.repository.UserRepository;
import java.util.Optional;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String identifier) throws UsernameNotFoundException {
        if (identifier == null || identifier.isBlank()) {
            throw new UsernameNotFoundException("User not found.");
        }
        String trimmed = identifier.trim();
        Optional<User> matched = trimmed.contains("@")
                ? userRepository.findByEmailIgnoreCase(trimmed)
                        .or(() -> userRepository.findByUsernameIgnoreCase(trimmed))
                : userRepository.findByUsernameIgnoreCase(trimmed)
                        .or(() -> userRepository.findByEmailIgnoreCase(trimmed));
        User user = matched.orElseThrow(() -> new UsernameNotFoundException("User not found."));
        return new UserPrincipal(user);
    }
}
