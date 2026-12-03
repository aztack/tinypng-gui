use regex::Regex;
use std::path::Path;

pub fn normalize_slashes(value: &str) -> String {
    value.replace('\\', "/")
}

pub fn glob_to_regex_source(pattern: &str) -> String {
    let normalized = normalize_slashes(pattern);
    let chars: Vec<char> = normalized.chars().collect();
    let mut source = String::with_capacity(normalized.len() * 2);
    let mut index = 0;

    while index < chars.len() {
        let ch = chars[index];
        let next = chars.get(index + 1).copied();
        let after_next = chars.get(index + 2).copied();

        if ch == '*' && next == Some('*') && after_next == Some('/') {
            source.push_str("(?:.*/)?");
            index += 3;
        } else if ch == '*' && next == Some('*') {
            source.push_str(".*");
            index += 2;
        } else if ch == '*' {
            source.push_str("[^/]*");
            index += 1;
        } else if ch == '?' {
            source.push_str("[^/]");
            index += 1;
        } else {
            source.push_str(&regex::escape(&ch.to_string()));
            index += 1;
        }
    }

    source
}

pub fn glob_to_regex(pattern: &str) -> Result<Regex, String> {
    let source = glob_to_regex_source(pattern);
    Regex::new(&format!("^{source}$"))
        .map_err(|err| format!("Invalid glob pattern '{pattern}': {err}"))
}

#[derive(Debug, Clone)]
pub struct GlobMatcher {
    is_absolute: bool,
    regex: Regex,
}

impl GlobMatcher {
    pub fn compile(pattern: &str) -> Result<Self, String> {
        let trimmed = pattern.trim();
        let is_absolute = Path::new(trimmed).is_absolute();
        let cleaned = if is_absolute {
            normalize_slashes(trimmed)
        } else {
            normalize_slashes(trimmed)
                .trim_start_matches("./")
                .to_string()
        };
        let regex = glob_to_regex(&cleaned)?;
        Ok(Self { is_absolute, regex })
    }

    pub fn is_match(&self, absolute_path: &Path, relative_to_base: &str) -> bool {
        if self.is_absolute {
            let abs_norm = normalize_slashes(&absolute_path.to_string_lossy());
            self.regex.is_match(&abs_norm)
        } else {
            self.regex.is_match(&normalize_slashes(relative_to_base))
        }
    }
}

pub fn compile_matchers(patterns: &[String]) -> Result<Vec<GlobMatcher>, String> {
    patterns
        .iter()
        .map(|p| p.trim())
        .filter(|p| !p.is_empty())
        .map(GlobMatcher::compile)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::GlobMatcher;
    use std::path::Path;

    #[test]
    fn matches_relative_and_recursive_globs() {
        let include = GlobMatcher::compile("icons/**/*.png").unwrap();
        assert!(include.is_match(Path::new("/repo/icons/logo.png"), "icons/logo.png"));
        assert!(include.is_match(Path::new("/repo/icons/a/b/logo.png"), "icons/a/b/logo.png"));
        assert!(!include.is_match(Path::new("/repo/images/logo.png"), "images/logo.png"));

        let exclude = GlobMatcher::compile("**/*.backup.png").unwrap();
        assert!(exclude.is_match(Path::new("/repo/a/x.backup.png"), "a/x.backup.png"));
        assert!(exclude.is_match(Path::new("/repo/x.backup.png"), "x.backup.png"));
        assert!(!exclude.is_match(Path::new("/repo/x.png"), "x.png"));
    }

    #[test]
    fn normalizes_windows_separators() {
        let matcher = GlobMatcher::compile(r"src\assets\*.webp").unwrap();
        assert!(matcher.is_match(Path::new(r"C:\repo\src\assets\a.webp"), r"src\assets\a.webp"));
    }
}
