package backend;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

public class Contact {
    private String id;
    private String name;
    private String email;
    private String phone;
    private String company;
    private List<String> tags;
    private Instant updatedAt;

    public Contact(String id, String name, String email, String phone, String company, List<String> tags, Instant updatedAt) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.phone = phone;
        this.company = company;
        this.tags = tags;
        this.updatedAt = updatedAt;
    }

    public static Contact fromCsvRow(String csvRow) {
        String[] columns = CsvSupport.splitCsvLine(csvRow);
        return new Contact(
                getValue(columns, 0),
                getValue(columns, 1),
                getValue(columns, 2),
                getValue(columns, 3),
                getValue(columns, 4),
                parseTags(getValue(columns, 5)),
                parseInstant(getValue(columns, 6))
        );
    }

    public String toCsvRow() {
        return String.join(",",
                CsvSupport.escape(id),
                CsvSupport.escape(name),
                CsvSupport.escape(email),
                CsvSupport.escape(phone),
                CsvSupport.escape(company),
                CsvSupport.escape(String.join("|", tags)),
                CsvSupport.escape(updatedAt.toString())
        );
    }

    private static String getValue(String[] array, int index) {
        if (index >= array.length) {
            return "";
        }
        return array[index];
    }

    private static List<String> parseTags(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }
        return Arrays.stream(value.split("\\|"))
                .map(String::trim)
                .filter(v -> !v.isEmpty())
                .collect(Collectors.toList());
    }

    private static Instant parseInstant(String value) {
        if (value == null || value.isBlank()) {
            return Instant.now();
        }
        return Instant.parse(value);
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getCompany() {
        return company;
    }

    public List<String> getTags() {
        return tags;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setId(String id) {
        this.id = id;
    }

    public void setName(String name) {
        this.name = name;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public void setCompany(String company) {
        this.company = company;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    @Override
    public String toString() {
        return "Contact{" +
                "id='" + id + '\'' +
                ", name='" + name + '\'' +
                ", email='" + email + '\'' +
                ", phone='" + phone + '\'' +
                ", company='" + company + '\'' +
                ", tags=" + tags +
                ", updatedAt=" + updatedAt +
                '}';
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Contact contact = (Contact) o;
        return Objects.equals(id, contact.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}

