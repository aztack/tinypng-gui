use super::glob::{glob_to_regex_source, normalize_slashes};
use regex::Regex;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone)]
struct GitIgnoreRule {
    matcher: Regex,
    negated: bool,
    directory_only: bool,
}

#[derive(Debug, Clone, Default)]
pub struct GitIgnoreMatcher {
    rules: Vec<GitIgnoreRule>,
}

fn parse_line(line: &str) -> Option<GitIgnoreRule> {
    let trimmed = line.trim();
    if trimmed.is_empty() || trimmed.starts_with('#') {
        return None;
    }

    let (negated, mut pattern) = if let Some(rest) = trimmed.strip_prefix('!') {
        (true, rest.to_string())
    } else {
        (false, trimmed.to_string())
    };

    if pattern.is_empty() {
        return None;
    }

    pattern = normalize_slashes(&pattern);
    let directory_only = pattern.ends_with('/');
    pattern = pattern.trim_end_matches('/').to_string();
    if pattern.is_empty() {
        return None;
    }

    let anchored = pattern.starts_with('/');
    if anchored {
        pattern = pattern.trim_start_matches('/').to_string();
    }

    let source = glob_to_regex_source(&pattern);
    let regex_str = if anchored {
        format!("^{source}(?:/.*)?$")
    } else {
        format!("(?:^|.*/){source}(?:/.*)?$")
    };

    let matcher = Regex::new(&regex_str).ok()?;
    Some(GitIgnoreRule {
        matcher,
        negated,
        directory_only,
    })
}

impl GitIgnoreMatcher {
    pub fn load(root_dir: &Path, enabled: bool) -> Result<Self, String> {
        if !enabled {
            return Ok(Self::default());
        }

        let ignore_path = root_dir.join(".gitignore");
        match fs::read_to_string(&ignore_path) {
            Ok(raw) => {
                let rules = raw.lines().filter_map(parse_line).collect();
                Ok(Self { rules })
            }
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(Self::default()),
            Err(err) => Err(format!("Failed to read {}: {err}", ignore_path.display())),
        }
    }

    pub fn is_git_internal(relative_path: &str) -> bool {
        let rel = normalize_slashes(relative_path);
        rel == ".git" || rel.starts_with(".git/")
    }

    pub fn is_ignored(&self, relative_path: &str, is_directory: bool) -> bool {
        let rel = normalize_slashes(relative_path);
        if rel.is_empty() || rel.starts_with("..") {
            return false;
        }

        if Self::is_git_internal(&rel) {
            return true;
        }

        let mut ignored = false;
        for rule in &self.rules {
            if rule.directory_only && !is_directory && !rel.contains('/') {
                continue;
            }
            if rule.matcher.is_match(&rel) {
                ignored = !rule.negated;
            }
        }
        ignored
    }
}

#[cfg(test)]
mod tests {
    use super::GitIgnoreMatcher;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn parses_gitignore_and_always_excludes_git() {
        let dir = tempdir().unwrap();
        fs::write(dir.path().join(".gitignore"), "dist/
*.tmp.png
!dist/keep.png
").unwrap();

        let enabled = GitIgnoreMatcher::load(dir.path(), true).unwrap();
        assert!(enabled.is_ignored(".git/config", false));
        assert!(enabled.is_ignored("dist/banner.png", false));
        assert!(!enabled.is_ignored("dist/keep.png", false));
        assert!(enabled.is_ignored("assets/a.tmp.png", false));
        assert!(!enabled.is_ignored("assets/a.png", false));

        let disabled = GitIgnoreMatcher::load(dir.path(), false).unwrap();
        assert!(disabled.is_ignored(".git/HEAD", false));
        assert!(!disabled.is_ignored("dist/banner.png", false));
    }
}
