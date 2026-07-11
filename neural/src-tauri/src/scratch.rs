use win_icon_extractor::get_icon_webp;

fn main() {
    let lnk_path = r#"C:\ProgramData\Microsoft\Windows\Start Menu\Programs\Google Chrome.lnk"#;
    let webp = get_icon_webp(lnk_path).unwrap();
    println!("Webp size: {}", webp.len());
}
