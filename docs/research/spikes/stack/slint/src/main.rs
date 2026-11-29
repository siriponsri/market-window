#![windows_subsystem = "windows"]

slint::slint! {
    import { LineEdit } from "std-widgets.slint";

    export component Spike inherits Window {
        title: "MW Slint Spike";
        width: 640px;
        height: 400px;
        background: white;
        default-font-family: "Leelawadee UI";
        default-font-size: 18px;

        Text {
            x: 24px; y: 36px;
            text: "ผู้ใช้กำลังค้นข้อมูลยาเพื่อวางแผนขึ้นทะเบียน";
            font-size: 24px;
            font-weight: 700;
            color: #16253a;
        }
        LineEdit {
            x: 24px; y: 92px; width: 370px; height: 38px;
            placeholder-text: "ค้นข้อมูลยา";
        }
        Rectangle { x: 24px; y: 222px; width: 44px; height: 30px; background: #168b65; }
        Rectangle { x: 84px; y: 192px; width: 44px; height: 60px; background: #168b65; }
        Rectangle { x: 144px; y: 162px; width: 44px; height: 90px; background: #168b65; }
        Text { x: 24px; y: 256px; text: "A 3"; color: #16253a; }
        Text { x: 84px; y: 256px; text: "B 6"; color: #16253a; }
        Text { x: 144px; y: 256px; text: "C 9"; color: #16253a; }
    }
}

fn main() {
    Spike::new().expect("create Slint window").run().expect("run Slint spike");
}
