package order

import "testing"

func TestFormatLine(t *testing.T) {
	cases := []struct {
		qty                                          int
		unit, audience, size, product, process, want string
	}{
		{2, "件", "女士", "", "打底衫", "", "2件女士打底衫"},
		{2, "套", "男士", "", "秋衣秋裤", "锁边", "2套男士秋衣秋裤锁边"},
		{1, "套", "儿童", "130", "秋衣秋裤", "无骨", "1套儿童130码秋衣秋裤无骨"},
		{2, "件", "", "", "背心", "普通", "2件背心"},
		{1, "条", "", "", "秋裤", "无骨", "1条秋裤无骨"},
		{1, "套", "女士", "XL", "秋衣秋裤", "无骨", "1套女士XL秋衣秋裤无骨"},
	}
	for _, tc := range cases {
		got := FormatLine(tc.qty, tc.unit, tc.audience, tc.size, tc.product, tc.process)
		if got != tc.want {
			t.Fatalf("got %q want %q", got, tc.want)
		}
	}
}
