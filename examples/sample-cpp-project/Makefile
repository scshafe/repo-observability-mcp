CC = gcc
CFLAGS = -Wall -g

all: main

main: main.o utils.o
	$(CC) -o main main.o utils.o

main.o: src/main.cpp
	$(CC) $(CFLAGS) -c src/main.cpp

utils.o: src/utils.cpp
	$(CC) $(CFLAGS) -c src/utils.cpp

clean:
	rm -f *.o main
