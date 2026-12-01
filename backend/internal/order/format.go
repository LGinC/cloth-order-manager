package order

import (
	"fmt"
	"slices"
	"strings"
	"unicode"

	"cloth-order-manager/internal/model"
)

func FormatLine(quantity int, unit, audience, size, product, process string) string {
	var b strings.Builder
	fmt.Fprintf(&b, "%d%s", quantity, unit)
	b.WriteString(audience)
	if size != "" {
		b.WriteString(size)
		if isDigits(size) {
			b.WriteString("码")
		}
	}
	b.WriteString(product)
	if process != "" && process != "普通" {
		b.WriteString(process)
	}
	return b.String()
}

func FormatItem(item model.OrderItem) string {
	a := item.Attributes
	label := FormatLine(item.Quantity, item.Unit, a["人群"], a["尺码"], item.StyleName, a["工艺"])
	var extra []string
	for key := range a {
		if key != "人群" && key != "尺码" && key != "工艺" {
			extra = append(extra, key)
		}
	}
	if len(extra) == 0 {
		return label
	}
	slices.Sort(extra)
	var b strings.Builder
	b.WriteString(label)
	for _, key := range extra {
		fmt.Fprintf(&b, " · %s：%s", key, a[key])
	}
	return b.String()
}

func isDigits(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if !unicode.IsDigit(r) {
			return false
		}
	}
	return true
}
