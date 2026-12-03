use regex::Regex;
use std::sync::OnceLock;

static SIZE_RE: OnceLock<Regex> = OnceLock::new();

pub fn parse_size(value: &str) -> Result<u64, String> {
    let trimmed = value.trim().to_ascii_lowercase();
    if trimmed.is_empty() {
        return Ok(0);
    }

    let re = SIZE_RE.get_or_init(|| {
        Regex::new(r"^(\d+(?:\.\d+)?)(b|kb|k|mb|m)?$").expect("valid size regex")
    });

    let caps = re
        .captures(&trimmed)
        .ok_or_else(|| format!("Invalid size: {value}"))?;

    let amount: f64 = caps[1]
        .parse()
        .map_err(|_| format!("Invalid size: {value}"))?;
    let unit = caps.get(2).map(|m| m.as_str()).unwrap_or("b");
    let multiplier = match unit {
        "mb" | "m" => 1024.0 * 1024.0,
        "kb" | "k" => 1024.0,
        _ => 1.0,
    };

    Ok((amount * multiplier).floor() as u64)
}

#[cfg(test)]
mod tests {
    use super::parse_size;

    #[test]
    fn parses_bytes_kb_and_mb() {
        assert_eq!(parse_size("512").unwrap(), 512);
        assert_eq!(parse_size("512b").unwrap(), 512);
        assert_eq!(parse_size("10kb").unwrap(), 10 * 1024);
        assert_eq!(parse_size("10K").unwrap(), 10 * 1024);
        assert_eq!(parse_size("1.5mb").unwrap(), (1.5 * 1024.0 * 1024.0) as u64);
        assert_eq!(parse_size("").unwrap(), 0);
        assert!(parse_size("abc").is_err());
    }
}
