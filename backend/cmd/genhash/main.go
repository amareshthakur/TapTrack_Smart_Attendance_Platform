package main

import (
	"fmt"

	"golang.org/x/crypto/bcrypt"
)

func main() {
	password := "Admin@123"
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		panic(err)
	}
	fmt.Printf("Password: %s\n", password)
	fmt.Printf("Hash: %s\n", hash)

	// Verify the hash works
	err = bcrypt.CompareHashAndPassword(hash, []byte(password))
	if err != nil {
		fmt.Printf("VERIFICATION FAILED: %v\n", err)
	} else {
		fmt.Println("VERIFICATION: OK")
	}

	// Also verify the OLD hash we used
	oldHash := "$2a$10$6EiNAK9XGMRgMjJE/MqskOjHOynUVGeG3TzQTgWRKCuhozxYhc74m"
	err = bcrypt.CompareHashAndPassword([]byte(oldHash), []byte(password))
	if err != nil {
		fmt.Printf("OLD HASH VERIFICATION FAILED: %v\n", err)
	} else {
		fmt.Println("OLD HASH VERIFICATION: OK")
	}
}
